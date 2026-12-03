"""Newspaper worker: spool -> OCR -> Gemini (choose, write) -> database -> outbox. One thread per Gemini key."""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

import articles as A
import edition as E
import filename as F
import two_step as T

W = Path(os.environ.get("WORK", "/w"))
SPOOL, PDF, CACHE, OUTBOX = W / "spool", W / "pdf", W / "cache", W / "outbox"
KST = timezone(timedelta(hours=9))
STORIES = 6
SCHEMA = """
create table if not exists papers (
  id bigint generated always as identity primary key, sha256 text not null unique, filename text not null, outlet text not null,
  edition date not null, chat_id bigint, message_id bigint, status text not null default 'queued' check (status in ('queued','running','done','failed')),
  attempts int not null default 0, next_try timestamptz not null default now(), error text, stories jsonb, created timestamptz not null default now(), finished timestamptz);
create table if not exists cards (
  id text primary key, paper_id bigint not null references papers, edition date not null, position int not null, data jsonb not null,
  created timestamptz not null default now());
create index if not exists cards_edition on cards (edition);
create table if not exists gemini_calls (
  id bigint generated always as identity primary key, paper_id bigint references papers, key text not null, status int not null,
  prompt int not null default 0, output int not null default 0, at timestamptz not null default now());
"""


def db():
    return psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row, connect_timeout=10)


def outlet_of(name):
    for pat, short in ((r"\bFT\b|financial times", "FT"), (r"\bNYT\b|new york times", "NYT"), (r"\bWSJ\b|wall street", "WSJ"),
                       (r"\bWP\b|\bwapo\b|washington post", "WaPo"), (r"\btimes\b", "The Times")):
        if re.search(pat, name, re.I):
            return short
    return name[:40]


def edition_of(pub, today):
    """A fresh paper joins today's pack (US papers carry yesterday's date); an old one goes to its own day."""
    d = date.fromisoformat(pub) if pub else today
    return d if d < today - timedelta(days=2) else today


# ---------------------------------------------------------------- intake
def ingest(conn, parse_meta, pages_of, say, today=None):
    """Register every finished upload once. The database row and the copied file appear together; the spool is cleared last."""
    for note in sorted(SPOOL.glob("*.json")):
        pdf = note.with_suffix(".pdf")
        try:
            n = json.loads(note.read_text(encoding="utf-8"))
            if not pdf.exists():
                note.unlink()
                continue
            with open(pdf, "rb") as f:
                sha = hashlib.file_digest(f, "sha256").hexdigest()
            count = pages_of(pdf)
            if not 1 <= count <= 200:
                raise ValueError(f"{count} pages")
            meta = parse_meta(n["filename"])
            with conn.transaction():
                row = conn.execute("""insert into papers (sha256, filename, outlet, edition, chat_id, message_id) values (%s,%s,%s,%s,%s,%s)
                    on conflict (sha256) do nothing returning id""", (sha, n["filename"], outlet_of(meta["outlet"]),
                    edition_of(meta["pub_date"], today or datetime.now(KST).date()), n.get("chat_id"), n.get("message_id"))).fetchone()
                if row:
                    shutil.copyfile(pdf, PDF / f"p{row['id']}.pdf")
            say(n, f"📥 [{n['filename']}] {count}면, 글자 읽기 대기" if row else f"↩️ [{n['filename']}] 이미 받은 신문이에요")
        except psycopg.Error:
            raise
        except Exception as e:
            print(f"rejected {note.name}: {type(e).__name__} {e}", flush=True)
            bad = SPOOL / "bad"
            bad.mkdir(exist_ok=True)
            for p in (pdf, note):
                if p.exists():
                    p.replace(bad / p.name)
            continue
        pdf.unlink()
        note.unlink()


# ---------------------------------------------------------------- keys
# a 503 is one model being full, whichever key asks: the next model answers while the first one cannot
MODELS = (os.environ.get("GEMINI_MODEL", "gemini-3.8-flash"), "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3-flash-preview")


class Keys:
    """Every thread starts on its own key, so the load is spread. 429/401/403 is about the key: rest it and use the next one.
    Anything else is about the model: ask the next model once. When none can answer, the paper goes back to the queue."""
    def __init__(self, keys, post, models=MODELS):
        self.keys, self.post, self.models, self.rest = keys, post, tuple(dict.fromkeys(models)), {}
        self.good = (None, 0)     # the model that answered last, asked first for 30 minutes

    def caller(self, home, record):
        def call(system, text, schema):
            n, refused = home, 0
            last, until = self.good
            for model in sorted(self.models, key=lambda m: m != last or time.time() > until):
                for _ in self.keys:
                    label, key = self.keys[n % len(self.keys)]
                    n += 1
                    if time.time() < self.rest.get(label, 0):
                        continue
                    status, txt, finish, usage = self.post(key, model, system, text, schema)
                    record(f"{label} {model}", status, usage)
                    if status == 200:
                        if model != last or time.time() > until:
                            self.good = (model, time.time() + 1800)
                        return txt, finish, usage
                    if status in (429, 401, 403):
                        self.rest[label] = time.time() + (3600 if status == 429 else 14400)
                        continue
                    refused += status == 400
                    break
            if refused == len(self.models):
                raise ValueError("Gemini refused the request (400)")
            raise T.Busy("no model could answer")
        return call


def gemini_post(G):
    import httpx

    def post(key, model, system, text, schema):
        pl = G.build_payload(system, schema, text, [], [], 0)
        pl["generationConfig"]["maxOutputTokens"] = T.MAX_OUT
        try:
            r = httpx.post(G.API_URL.replace(G.MODEL, model), headers={"x-goog-api-key": key}, json=pl, timeout=httpx.Timeout(90, connect=30))
        except httpx.HTTPError:
            return 0, "", "", {}
        if r.status_code != 200:
            return r.status_code, "", "", {}
        js = r.json()
        c = (js.get("candidates") or [{}])[0]
        return 200, "".join(p.get("text", "") for p in (c.get("content") or {}).get("parts") or []), c.get("finishReason", ""), G._usage(js)
    return post


# ---------------------------------------------------------------- one paper
OCR_LOCK = threading.Lock()      # OCR uses every core; papers take turns


def run_ocr(name):
    with OCR_LOCK:
        for script, args in (("ocr_cache.py", [name, "1-200", "2500"]), ("split_cols.py", [name, "2500"])):
            r = subprocess.run([sys.executable, str(Path(__file__).parent / script), *args], capture_output=True, text=True, timeout=3600)
            if r.returncode:
                raise RuntimeError(f"{script}: {r.stderr[-300:]}")


def recent_issues(conn, paper):
    """The last two weeks' story names with their newest headline, newest first. C and D cards are left out; a card without attention counts."""
    # shortcut: papers worked on at the same moment do not see each other's names, matters only for a story new that day
    rows = conn.execute("""select data->>'storyline' k, data->>'title' t from cards where data ? 'storyline' and paper_id <> %s
        and coalesce(data->>'attention', 'B') not in ('C', 'D') and edition between %s::date - 14 and %s::date order by edition, paper_id, position""", (paper["id"], paper["edition"], paper["edition"])).fetchall()
    seen = {}
    for r in rows:
        seen.pop(r["k"], None)
        seen[r["k"]] = r["t"]
    return list(reversed(seen.items()))[:40]


def story_history(conn, paper):
    """{storyline: [(day, headline), ...]} from earlier days, oldest first, one headline a day (the first paper's top card)."""
    rows = conn.execute("""select distinct on (data->>'storyline', edition) data->>'storyline' k, edition::text d, data->>'title' t from cards
        where data ? 'storyline' and coalesce(data->>'attention', 'B') not in ('C', 'D') and edition between %s::date - 14 and %s::date - 1
        order by data->>'storyline', edition, paper_id, position""", (paper["edition"], paper["edition"])).fetchall()
    out = {}
    for r in rows:
        out.setdefault(r["k"], []).append((r["d"], r["t"]))
    return out


def process(conn, paper, call, ocr=run_ocr):
    name, day = f"p{paper['id']}", paper["edition"].isoformat()
    if not (CACHE / f"{name}_s" / "done").exists():
        ocr(name)
        (CACHE / f"{name}_s" / "done").touch()
    out = W / "lists" / name
    arts, listing, shown = E.listing_of(CACHE / f"{name}_s", out)
    stories = paper["stories"]
    if not stories:          # kept, so a retry does not pay for choosing again
        stories, _ = E.choose(shown, listing, call, STORIES)
        conn.execute("update papers set stories = %s where id = %s", (json.dumps(stories), paper["id"]))
    today = [r["data"] for r in conn.execute("select data from cards where edition = %s and paper_id <> %s and coalesce(data->>'attention', 'B') not in ('C', 'D') order by paper_id, position", (paper["edition"], paper["id"]))]
    cards, held, _ = E.write_cards(E.trim(arts), stories, paper["outlet"], day, call, today, recent_issues(conn, paper), story_history(conn, paper))
    if not cards:
        raise ValueError("no card passed the checks: " + "; ".join(f"{h}: {p}" for h, p in held)[:300])
    with conn.transaction():
        for k, c in enumerate(cards):
            conn.execute("insert into cards (id, paper_id, edition, position, data) values (%s,%s,%s,%s,%s) on conflict (id) do nothing",
                         (c["id"], paper["id"], paper["edition"], k, json.dumps(c, ensure_ascii=False)))
        conn.execute("update papers set status = 'done', error = %s, finished = now() where id = %s", ("; ".join(f"{h}: {p}" for h, p in held)[:2000] or None, paper["id"]))
    return cards, held


def export(conn, edition):
    """Whole-day file for the publisher, swapped in so it never reads half of one."""
    rows = conn.execute("select c.data, p.outlet from cards c join papers p on p.id = c.paper_id where c.edition = %s order by c.paper_id, c.position", (edition,)).fetchall()
    tmp = OUTBOX / f"{edition}.{threading.get_ident()}.tmp"
    tmp.write_text(json.dumps([{"outlet": r["outlet"], "card": r["data"]} for r in rows], ensure_ascii=False), encoding="utf-8")
    tmp.replace(OUTBOX / f"{edition}.json")


CLAIM = """update papers set status = 'running', attempts = attempts + 1 where id = (select id from papers
  where status = 'queued' and next_try <= now() order by id for update skip locked limit 1) returning *"""


def step(conn, keys, home, say, ocr=run_ocr):
    """Do one paper if there is one. -> False when the queue is empty."""
    p = conn.execute(CLAIM).fetchone()
    if not p:
        return False
    used = [0, 0]

    def record(label, status, usage):
        used[0] += usage.get("prompt", 0)
        used[1] += usage.get("output", 0)
        conn.execute("insert into gemini_calls (paper_id, key, status, prompt, output) values (%s,%s,%s,%s,%s)",
                     (p["id"], label, status, usage.get("prompt", 0), usage.get("output", 0)))
    try:
        cards, held = process(conn, p, keys.caller(home, record), ocr)
        export(conn, p["edition"])
        say(p, f"✅ [{p['filename']}] 카드 {len(cards)}장, 토큰 {sum(used):,} (입력 {used[0]:,} / 출력 {used[1]:,})" + (f", 확인 필요 {len(held)}건" if held else ""))
        for q in (PDF / f"p{p['id']}.pdf", CACHE / f"p{p['id']}", CACHE / f"p{p['id']}_s", W / "lists" / f"p{p['id']}"):
            shutil.rmtree(q, ignore_errors=True) if q.is_dir() else q.unlink(missing_ok=True)
    except psycopg.Error:
        raise
    except Exception as e:
        busy = isinstance(e, T.Busy)
        over = p["attempts"] >= (24 if busy else 3)
        wait = min(5 * 2 ** (p["attempts"] - 1), 30) if busy else 2
        conn.execute("update papers set status = %s, error = %s, next_try = now() + make_interval(mins => %s) where id = %s and status = 'running'",
                     ("failed" if over else "queued", f"{type(e).__name__}: {e}"[:2000], wait, p["id"]))
        print(f"paper {p['id']} attempt {p['attempts']}: {type(e).__name__} {e}", flush=True)
        say(p, f"❌ [{p['filename']}] 실패: {str(e)[:150]}" if over else f"⏳ [{p['filename']}] {'Gemini 혼잡' if busy else '오류'}, {wait}분 뒤 다시 시도 ({p['attempts']}회)")
    return True


def telegram(token):
    import httpx

    def say(p, text):
        if p.get("chat_id") and p.get("message_id"):
            try:
                httpx.post(f"http://telegram-bot-api:8081/bot{token}/editMessageText", json={"chat_id": p["chat_id"], "message_id": p["message_id"], "text": text}, timeout=20)
            except httpx.HTTPError:
                pass         # a status line is never worth failing a paper for
    return say


def forever(work, pause):
    while True:
        try:
            with db() as conn:
                conn.autocommit = True
                while True:
                    if not work(conn):
                        time.sleep(pause)
        except Exception as e:
            print(f"{type(e).__name__}: {e}", flush=True)
            time.sleep(10)


def main():
    sys.path.insert(0, "/bot")
    import gemini_extractor as G
    import pymupdf
    for d in (SPOOL, PDF, CACHE, OUTBOX):
        d.mkdir(parents=True, exist_ok=True)
    keys = [(label, key) for label, key, free in G.KEYS if free]
    assert keys, "no free Gemini key"
    with db() as conn:
        conn.execute(SCHEMA)
        # shortcut: one worker container only, so anything still 'running' was cut off by a restart
        conn.execute("update papers set status = 'queued', next_try = now() where status = 'running'")
    for old in conn_editions():
        with db() as conn:
            export(conn, old)
    pool, say = Keys(keys, gemini_post(G)), telegram(os.environ["BOT_TOKEN"].strip())

    def pages(path):
        with pymupdf.open(path, filetype="pdf") as d:
            return len(d)
    for home in range(len(keys)):
        threading.Thread(target=forever, args=(lambda c, h=home: step(c, pool, h, say), 5), daemon=True).start()
    print(f"worker up, {len(keys)} keys", flush=True)
    forever(lambda c: ingest(c, F.parse_meta, pages, say), 5)


def conn_editions():
    """Editions finished in the last day: exported again at start in case a restart fell between saving and exporting."""
    with db() as conn:
        return [r["edition"] for r in conn.execute("select distinct edition from papers where status = 'done' and finished > now() - interval '1 day'")]


if __name__ == "__main__":
    main()

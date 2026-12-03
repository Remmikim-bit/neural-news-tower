"""Needs a throwaway Postgres in DATABASE_URL. No AI, no network, no OCR."""
import json
import os
import subprocess
import tempfile
import threading
import unittest
from datetime import date
from pathlib import Path

os.environ["WORK"] = tempfile.mkdtemp()
import psycopg
import edition as E
import two_step as T
import worker as W

DAY = date(2026, 11, 30)
for d in (W.SPOOL, W.PDF, W.CACHE, W.OUTBOX):
    d.mkdir(parents=True)


def meta(fn):
    return {"outlet": fn.split("_")[0], "pub_date": "2026-11-30"}


def raw(i, **kw):
    return {"id": i, "title": "제목", "hook": "요약", "figure": "핵심", "figureLabel": "값", "storyline": "", "same": "", "category": "economy",
            "country": {"code": "US", "name": "미국"}, "location": {"name": "뉴욕", "lat": 40, "lng": -74}, "bullets": ["본문"], **kw}


class Case(unittest.TestCase):
    def setUp(self):
        self.c = psycopg.connect(os.environ["DATABASE_URL"], row_factory=W.dict_row, autocommit=True)
        self.c.execute("drop table if exists gemini_calls, cards, papers")
        self.c.execute(W.SCHEMA)
        self.said, self.ocr_runs, self.seen = [], [], []
        for d in (W.SPOOL, W.PDF, W.CACHE, W.OUTBOX):
            subprocess.run(["sh", "-c", f"rm -rf {d}/*"])
        self.real = E.listing_of

        def listing(cache, out):
            p = cache.name[:-2]
            arts = [{"id": f"{p}-01-{k}", "paper": p, "page": 1, "head": f"Head {k}", "words": 9, "sents": [f"Sales rose {k}% in the first quarter."]} for k in (3, 4)]
            return arts, "list", arts
        E.listing_of = listing

    def tearDown(self):
        E.listing_of = self.real
        self.c.close()

    def drop(self, uid="u1", fn="FT_x.pdf", body=b"%PDF one"):
        (W.SPOOL / f"{uid}.pdf").write_bytes(body)
        (W.SPOOL / f"{uid}.json").write_text(json.dumps({"filename": fn, "chat_id": 1, "message_id": 2}))

    def say(self, p, text):
        self.said.append(text)

    def ingest(self, pages=lambda p: 10):
        W.ingest(self.c, meta, pages, self.say, DAY)

    def ocr(self, name):
        self.ocr_runs.append(name)
        (W.CACHE / f"{name}_s").mkdir(parents=True)

    def keys(self, *replies, n=3):
        """replies: one per request, (status, answer) or 'ok' for a fitting answer"""
        it = iter(replies)

        def post(key, model, system, text, schema):
            self.seen.append(f"{key}{model}")
            r = next(it, "ok")
            if r != "ok":
                return r[0], json.dumps(r[1]) if r[0] == 200 else "", "STOP", {"prompt": 7, "output": 3} if r[0] == 200 else {}
            if schema is E.PICK:
                ans = {"stories": [{"id": f"p{self.pid}-01-3", "attention": "R"}]}
            else:
                ans = [raw(f"p{self.pid}-01-3")]
            return 200, json.dumps(ans), "STOP", {"prompt": 7, "output": 3}
        return W.Keys([(f"k{i}", f"K{i}") for i in range(n)], post, ("a", "b"))

    def step(self, keys, home=0):
        r = self.c.execute("select min(id) m from papers where status='queued'").fetchone()
        self.pid = r["m"]
        return W.step(self.c, keys, home, self.say, self.ocr)

    def paper(self, i=None):
        return self.c.execute("select * from papers order by id desc limit 1").fetchone()

    def ready(self):
        self.c.execute("update papers set next_try = now()")

    def test_happy_path(self):
        self.drop(); self.ingest()
        self.assertEqual(list(W.SPOOL.glob("*.*")), [])
        self.assertTrue(self.step(self.keys()))
        p = self.paper()
        self.assertEqual((p["status"], p["outlet"], p["edition"]), ("done", "FT", DAY))
        rows = json.loads((W.OUTBOX / "2026-11-30.json").read_text())
        self.assertEqual((rows[0]["outlet"], rows[0]["card"]["id"]), ("FT", f"2026-11-30-p{p['id']}-01-3"))
        self.assertEqual(self.c.execute("select count(*) n, sum(prompt+output) t from gemini_calls").fetchone(), {"n": 2, "t": 20})
        self.assertEqual((list(W.PDF.iterdir()), list(W.CACHE.iterdir())), ([], []))
        self.assertIn("토큰 20", self.said[-1])
        self.assertFalse(self.step(self.keys()))

    def test_same_file_twice_is_one_paper(self):
        self.drop(); self.ingest(); self.drop("u2"); self.ingest()
        self.assertEqual(self.c.execute("select count(*) n from papers").fetchone()["n"], 1)
        self.assertIn("이미", self.said[-1])
        self.assertEqual(list(W.SPOOL.glob("*.*")), [])

    def test_unfinished_upload_is_left_alone(self):
        (W.SPOOL / "u1.pdf").write_bytes(b"%PDF half")
        self.ingest()
        self.assertTrue((W.SPOOL / "u1.pdf").exists())

    def test_bad_files_are_set_aside_and_do_not_block(self):
        def pages(p):
            if p.name in ("a.pdf",):
                raise ValueError("broken")
            return 999 if p.name == "b.pdf" else 5
        for uid in "abc":
            self.drop(uid, body=uid.encode())
        (W.SPOOL / "d.json").write_text("{not json"); (W.SPOOL / "d.pdf").write_bytes(b"x")
        self.ingest(pages)
        self.assertEqual(self.c.execute("select count(*) n from papers").fetchone()["n"], 1)
        self.assertEqual(sorted(p.name for p in (W.SPOOL / "bad").glob("*.pdf")), ["a.pdf", "b.pdf", "d.pdf"])

    def test_file_name_is_never_a_path(self):
        self.drop(fn="FT_../../etc/passwd'; drop table papers;--.pdf"); self.ingest()
        self.assertEqual([p.name for p in W.PDF.iterdir()], [f"p{self.paper()['id']}.pdf"])

    def test_threads_start_on_different_keys(self):
        for home in range(3):
            self.seen.clear()
            self.drop(f"u{home}", body=f"{home}".encode()); self.ingest(); self.step(self.keys(), home)
            self.assertEqual(self.seen, [f"K{home}a"] * 2)

    def test_503_asks_each_model_once_then_waits(self):
        self.drop(); self.ingest(); self.step(self.keys(*[(503, None)] * 9))
        p = self.paper()
        self.assertEqual((self.seen, p["status"], p["attempts"]), (["K0a", "K1b"], "queued", 1))
        self.assertFalse(self.step(self.keys()))
        self.assertIn("5분", self.said[-1])
        self.assertEqual(self.c.execute("select count(*) n from cards").fetchone()["n"], 0)

    def test_retry_pays_neither_for_ocr_nor_for_choosing(self):
        self.drop(); self.ingest()
        pid = self.paper()["id"]
        pick = (200, {"stories": [{"id": f"p{pid}-01-3", "attention": "R"}]})
        self.step(self.keys(pick, (503, None), (503, None)))
        self.assertEqual(self.paper()["status"], "queued")
        self.assertTrue(self.paper()["error"].startswith("Busy"))
        self.ready(); self.seen.clear(); self.step(self.keys((200, [raw(f"p{pid}-01-3")])))
        self.assertEqual((self.paper()["status"], self.seen, len(self.ocr_runs)), ("done", ["K0a"], 1))

    def test_429_rests_only_that_key(self):
        k = self.keys((429, None))
        self.drop(); self.ingest(); self.step(k)
        self.assertEqual((self.paper()["status"], self.seen), ("done", ["K0a", "K1a", "K1a"]))

    def test_next_model_answers_when_the_first_is_full(self):
        self.drop(); self.ingest(); self.step(self.keys((503, None)))
        self.assertEqual((self.paper()["status"], self.seen), ("done", ["K0a", "K1b", "K0b"]))

    def test_first_model_is_asked_again_after_half_an_hour(self):
        k = self.keys()
        k.good = ("b", 0)
        self.drop(); self.ingest(); self.step(k)
        self.assertEqual(self.seen, ["K0a", "K0a"])

    def test_a_model_that_is_gone_is_skipped(self):
        self.drop(); self.ingest(); self.step(self.keys((404, None)))
        self.assertEqual(self.paper()["status"], "done")

    def test_one_refusal_among_busy_models_is_still_busy(self):
        self.drop(); self.ingest(); self.step(self.keys((503, None), (400, None)))
        self.assertTrue(self.paper()["error"].startswith("Busy"))

    def test_gives_up_in_the_end(self):
        self.drop(); self.ingest()
        self.c.execute("update papers set attempts = 23")
        self.step(self.keys(*[(503, None)] * 9))
        self.assertEqual(self.paper()["status"], "failed")
        self.assertEqual(len(list(W.PDF.iterdir())), 1)

    def test_other_errors_stop_after_three(self):
        self.drop(); self.ingest()
        for _ in range(3):
            self.ready(); self.step(self.keys((400, None), (400, None)))
        self.assertEqual((self.paper()["status"], self.paper()["attempts"]), ("failed", 3))

    def test_no_usable_card_is_not_published(self):
        self.drop(); self.ingest(); pid = self.paper()["id"]
        self.step(self.keys("ok", (200, [raw(f"p{pid}-01-3", title="99%")])))
        self.assertEqual((self.paper()["status"], list(W.OUTBOX.iterdir())), ("queued", []))

    def test_two_workers_never_take_the_same_paper(self):
        for k in range(8):
            self.drop(f"u{k}", body=str(k).encode())
        self.ingest()
        got, lock = [], threading.Lock()

        def take():
            with psycopg.connect(os.environ["DATABASE_URL"], row_factory=W.dict_row, autocommit=True) as c:
                while r := c.execute(W.CLAIM).fetchone():
                    with lock:
                        got.append(r["id"])
        ts = [threading.Thread(target=take) for _ in range(4)]
        [t.start() for t in ts]; [t.join() for t in ts]
        self.assertEqual((len(got), len(set(got))), (8, 8))

    def second(self, fn, **kw):
        self.drop("u1"); self.ingest(); self.step(self.keys())
        first = self.c.execute("select id from cards").fetchone()["id"]
        self.drop("u2", fn, b"two"); self.ingest(); pid = self.paper()["id"]
        self.step(self.keys("ok", (200, [raw(f"p{pid}-01-3", **{k: first if v == "FIRST" else v for k, v in kw.items()})])))
        return first, self.c.execute("select data from cards where paper_id = %s", (pid,)).fetchone()["data"]

    def test_same_event_from_another_paper_points_at_the_first(self):
        first, card = self.second("NYT_x.pdf", same="FIRST")
        self.assertEqual(card["event"], first)

    def test_event_must_exist_and_be_another_paper(self):
        self.assertNotIn("event", self.second("NYT_x.pdf", same="2026-11-30-p1-99-9")[1])
        self.c.execute("truncate gemini_calls, cards, papers")
        self.assertNotIn("event", self.second("FT_y.pdf", same="FIRST")[1])

    def test_edition_day(self):
        self.assertEqual([W.edition_of(p, DAY) for p in (None, "2026-11-30", "2026-11-29", "2026-11-28", "2026-12-01")], [DAY] * 5)
        self.assertEqual(W.edition_of("2026-01-22", DAY), date(2026, 1, 22))

    def test_outlets(self):
        self.assertEqual([W.outlet_of(x) for x in ("FT ME", "NYT International", "The New York Times", "The Wall Street Journal", "The Times UK", "Le Monde", "WaPo Weekend")],
                         ["FT", "NYT", "NYT", "WSJ", "The Times", "Le Monde", "WaPo"])


class Issues(unittest.TestCase):
    def test_recent_names(self):
        c = W.db(); c.autocommit = True
        c.execute("drop table if exists gemini_calls, cards, papers"); c.execute(W.SCHEMA)
        def card(n, edition, key, title):
            c.execute("insert into papers (sha256, filename, outlet, edition) values (%s, 'f', 'FT', %s)", (str(n), edition))
            data = {"title": title, **({"storyline": key} if key else {})}
            c.execute("insert into cards values (%s, (select max(id) from papers), %s, 0, %s)", (str(n), edition, json.dumps(data)))
        card(1, "2026-11-16", "a", "첫날")
        card(2, "2026-11-15", "old", "오래됨")
        card(3, "2026-11-20", "b", "처음")
        card(4, "2026-11-25", "b", "둘째")
        card(5, "2026-11-30", "a", "새 제목")
        card(6, "2026-11-30", None, "이름 없음")
        card(7, "2026-12-01", "later", "나중 신문")
        card(8, "2026-11-30", "mine", "내 카드")
        me = {"id": c.execute("select max(id) m from papers").fetchone()["m"], "edition": DAY}
        self.assertEqual(W.recent_issues(c, me), [("a", "새 제목"), ("b", "둘째")])
        for n in range(50):
            card(100 + n, "2026-11-29", f"k{n}", "t")
        self.assertEqual(len(W.recent_issues(c, me)), 40)
        seen = []
        real, W.E.write_cards = W.E.write_cards, lambda *a: seen.append(a) or ([{"id": "x"}], [], 0)
        lists = W.E.listing_of, W.E.trim
        W.E.listing_of, W.E.trim = (lambda *a: ([], "", [])), (lambda a: a)
        try:
            (W.CACHE / f"p{me['id']}_s").mkdir(parents=True, exist_ok=True)
            W.process(c, {**me, "outlet": "FT", "stories": [["a", "B"]]}, None, lambda n: None)
        finally:
            W.E.write_cards = real
            W.E.listing_of, W.E.trim = lists
        self.assertEqual(len(seen[0][-2]), 40)
        self.assertEqual(seen[0][-1], W.story_history(c, me))
        # earlier days only, one headline a day, oldest first, C and D left out
        card(9, "2026-11-25", "b", "같은 날 다른 신문")
        card(10, "2026-11-28", "b", "셋째")
        card(11, DAY, "b", "오늘 것")
        c.execute("insert into papers (sha256, filename, outlet, edition) values ('12', 'f', 'FT', '2026-11-29')")
        c.execute("insert into cards values ('12', (select max(id) from papers), '2026-11-29', 0, %s)", (json.dumps({"title": "약한 소식", "storyline": "b", "attention": "D"}),))
        self.assertEqual(W.story_history(c, me)["b"], [("2026-11-20", "처음"), ("2026-11-25", "둘째"), ("2026-11-28", "셋째")])
        self.assertNotIn(None, W.story_history(c, me))
        c.execute("drop table gemini_calls, cards, papers"); c.execute(W.SCHEMA)


class Publish(unittest.TestCase):
    def setUp(self):
        import publish
        self.P, t = publish, Path(tempfile.mkdtemp())
        sh = lambda c: subprocess.run(["sh", "-c", c], check=True, capture_output=True, cwd=t)
        sh("git init -q --bare -b main r.git && git clone -q r.git s && cd s && git checkout -q -b main && mkdir -p public/decks && echo '{\"date\":\"2026-11-30\",\"cards\":[{\"id\":\"old\",\"attention\":\"R\"}]}' > public/decks/2026-11-30.json && git add . && git -c user.name=a -c user.email=a@a commit -qm x && git push -q origin main")
        self.t, self.site, self.out, self.sh = t, t / "s", t / "out", sh
        self.out.mkdir()

    def put(self, *ids):
        (self.out / "2026-11-30.json").write_text(json.dumps([{"outlet": "FT", "card": {"id": i, "attention": "B"}} for i in ids]))

    def remote(self):
        return json.loads(subprocess.run(["git", "-C", self.t / "r.git", "show", "main:public/decks/2026-11-30.json"], capture_output=True, text=True).stdout)["cards"]

    def test_adds_keeps_old_and_is_idempotent(self):
        for ids in (("a",), ("a", "b"), ("a", "b")):
            self.put(*ids); self.P.main(self.out, self.site)
        self.assertEqual([c["id"] for c in self.remote()], ["old", "a", "b"])
        self.assertEqual(list(self.out.iterdir()), [])
        log = subprocess.run(["git", "-C", self.t / "r.git", "log", "--oneline", "main"], capture_output=True, text=True).stdout
        self.assertEqual(log.count("\n"), 3)

    def test_only_safe_ids_reach_the_account_database(self):
        (self.t / "2026-12-01.json").write_text(json.dumps({"cards": [{"id": "x'); drop table cards;--"}, {"id": "2026-12-01-ft-1"}]}))
        rows = self.P.card_rows(self.t)
        self.assertEqual(len(rows), 5)
        self.assertEqual(rows[-1], "('2026-12-01-ft-1','2026-12-01',5,'{}')")

    def test_desk_review_goes_up_once(self):
        r = self.t / "review.json"
        self.assertFalse(self.P.publish_review(r, self.site))
        r.write_text('{"links": {}}')
        self.assertTrue(self.P.publish_review(r, self.site))
        self.assertFalse(self.P.publish_review(r, self.site))
        shown = subprocess.run(["git", "-C", self.t / "r.git", "show", "main:public/breaking/review.json"], capture_output=True, text=True).stdout
        self.assertEqual(shown, '{"links": {}}')

    def test_failed_push_keeps_the_file(self):
        self.put("a"); self.sh("mv r.git gone")
        with self.assertRaises(subprocess.CalledProcessError):
            self.P.main(self.out, self.site)
        self.sh("mv gone r.git"); self.P.main(self.out, self.site)
        self.assertEqual([c["id"] for c in self.remote()], ["old", "a"])


unittest.main()

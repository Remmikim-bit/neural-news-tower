"""NewsDeck deck builder.

Reads the News-Bot summaries for one edition date, asks Gemini to merge the same story across
outlets into Korean news cards (with category, country, tier and outlet views), generates one
abstract pack image per category, and writes the site's static files:

    /site/decks/<date>.json, /site/decks/latest.json, /site/packs/<date>/<category>.jpg

Runs inside the news-bot image (httpx + pymupdf), see build_deck.sh.
    python deck_builder.py [--date YYYY-MM-DD] [--days 1] [--no-art] [--dry-run]
"""
import argparse, base64, hashlib, json, os, re, sys, time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import httpx
import pymupdf as fitz

sys.path.append("/app")
from gemini_extractor import KEYS, COOLDOWN, parse_meta  # noqa: E402  (shared key pool and filename parser)

NEWS = Path(os.environ.get("NEWS_DIR", "/news"))
SITE = Path(os.environ.get("SITE_DIR", "/site"))
TEXT_MODEL = os.environ.get("DECK_TEXT_MODEL", "gemini-3.8-flash")
IMAGE_MODEL = os.environ.get("DECK_IMAGE_MODEL", "gemini-3.1-flash-image")
API = "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent"
KST = timezone(timedelta(hours=9))

CATEGORIES = {
    "economy": "경제",
    "politics": "정치",
    "world": "국제",
    "security": "안보·군사",
    "tech": "기술",
    "society": "사회·문화",
}
TYPES = ["ai", "semis", "tariff", "nk", "rates", "commodity", "security", "politics", "markets", "space", "law"]

# ------------------------------------------------------------------ input

def load_summaries(edition: date, days: int) -> list[dict]:
    """Every summary whose publication date falls in [edition - days, edition]."""
    lo = edition - timedelta(days=days)
    out = []
    for folder in ("inbox", "archive"):
        for p in sorted((NEWS / folder).glob("*_summary.*")):
            if p.suffix == ".json":
                doc = json.loads(p.read_text(encoding="utf-8"))
                meta = doc.get("meta", {})
                pub = meta.get("pub_date")
                text = json.dumps({"pages": doc.get("pages"), "articles": doc.get("articles")}, ensure_ascii=False)
                outlet, fmt = meta.get("outlet") or p.stem, "v2"
            elif p.suffix == ".md":
                if p.with_suffix(".json").exists():
                    continue  # the json twin carries the same content, structured
                text = p.read_text(encoding="utf-8")
                m = re.match(r"# Source:\s*(.+?)\s*\(\d+ pages\)", text)
                meta = parse_meta(m.group(1) if m else p.stem)
                pub, outlet, fmt = meta.get("pub_date"), meta.get("outlet") or p.stem, "v1"
            else:
                continue
            if not pub:
                continue
            d = date.fromisoformat(pub)
            if lo <= d <= edition:
                out.append({"file": p.name, "outlet": outlet, "pub_date": pub, "format": fmt, "text": text})
    return out


def previous_titles(edition: date) -> list[str]:
    """Yesterday's card titles, so continuing stories can be marked as evolving."""
    for back in range(1, 4):
        p = SITE / "decks" / f"{(edition - timedelta(days=back)).isoformat()}.json"
        if p.exists():
            try:
                return [c["title"] for c in json.loads(p.read_text(encoding="utf-8")).get("cards", [])]
            except (ValueError, KeyError):
                return []
    return []

# ------------------------------------------------------------------ gemini

def _post(cli: httpx.Client, model: str, payload: dict) -> dict:
    errs = []
    for label, key, is_free in sorted(KEYS, key=lambda k: k[2]):  # paid first: this runs once a day and must finish
        if time.time() < COOLDOWN.get(label, 0):
            continue
        for attempt in range(2):
            try:
                r = cli.post(API.format(model), headers={"x-goog-api-key": key}, json=payload)
            except httpx.HTTPError as e:
                errs.append(f"{label}:{type(e).__name__}")
                time.sleep(4)
                continue
            if r.status_code == 200:
                return r.json()
            errs.append(f"{label}:HTTP_{r.status_code}:{r.text[:160]}")
            if r.status_code in (429, 403):
                break
            if r.status_code == 400:
                raise RuntimeError(errs[-1])
            time.sleep(4)
    raise RuntimeError(" / ".join(errs) or "no usable key")


def _text(js: dict) -> str:
    parts = ((js.get("candidates") or [{}])[0].get("content") or {}).get("parts") or []
    return "".join(p.get("text", "") for p in parts if not p.get("thought"))


S, I, N, B = {"type": "STRING"}, {"type": "INTEGER"}, {"type": "NUMBER"}, {"type": "BOOLEAN"}
def _o(props, req=None): return {"type": "OBJECT", "properties": props, "required": req if req is not None else list(props)}
def _a(item): return {"type": "ARRAY", "items": item}

CARD_SCHEMA = _o({
    "cards": _a(_o({
        "id": S, "topic": S, "title": S, "hook": S, "figure": S, "figureLabel": S,
        "category": {"type": "STRING", "enum": list(CATEGORIES)},
        "rarity": {"type": "STRING", "enum": ["common", "rare", "holo", "legendary"]},
        "solemn": B,
        "types": _a({"type": "STRING", "enum": TYPES}),
        "korea": S,
        "country": _o({"code": S, "name": S}),
        "location": _o({"name": S, "lat": N, "lng": N}),
        "bullets": _a(S),
        "facts": _a(_o({"text": S, "quote": S, "src": S}, ["text", "src"])),
        "perspectives": _a(_o({"outlet": S, "label": S,
                               "stance": {"type": "STRING", "enum": ["critical", "neutral", "supportive", "alarm"]},
                               "take": S})),
        "numberClash": S,
        "evolutionStage": I,
        "evolutionSteps": _a(S),
    }, ["id", "topic", "title", "hook", "figure", "figureLabel", "category", "rarity", "solemn", "types",
        "country", "location", "bullets", "facts", "perspectives"])),
    "packArt": _a(_o({"category": {"type": "STRING", "enum": list(CATEGORIES)}, "motif": S})),
})

SYSTEM = f"""너는 한국 독자를 위한 국제 뉴스 편집장이다. 해외 종이신문 지면 요약(영문)들을 받아, 하루치 '뉴스 카드 덱'을 만든다.

규칙
1. 같은 사건을 다룬 여러 매체의 기사는 카드 1장으로 합친다. 매체별 시각은 perspectives에 매체마다 한 줄로 넣는다.
2. 카드는 18~30장. 지면에서 비중이 큰 기사(1면, 여러 매체가 다룬 기사, 한국 영향이 큰 기사)부터 고른다. 날씨, 스포츠 결과, 부고 단신은 넣지 않는다.
3. 모든 텍스트는 한국어(title 26자 이내, hook 45자 이내, bullets 2~4개, 각 70자 이내). 고유명사와 숫자는 원문 그대로 정확히. 숫자의 기준 기간을 섞지 않는다.
4. figure: 카드 앞면에 크게 놓을 핵심 숫자 하나(예: "−4.7%", "20%", "700,000+", "48시간"). 원문에 있는 숫자만. 숫자가 없으면 핵심 고유명사 한 단어. figureLabel은 그 숫자가 무엇인지 15자 이내.
5. category: {", ".join(f"{k}={v}" for k, v in CATEGORIES.items())}. 가장 잘 맞는 하나.
6. country: 사건이 일어난 나라 ISO 3166-1 alpha-2 코드와 한국어 이름. 국가 간 사건은 중심 국가. location: 사건 장소 이름(한국어)과 위도·경도.
7. rarity: legendary는 하루 최대 2장(여러 매체 1면 톱이거나 시장·한국에 가장 큰 영향), holo 최대 5장, rare는 의미 있는 주요 기사, 나머지 common.
8. solemn: 기사의 중심이 사람의 죽음·대량 인명 피해·재난 희생 그 자체일 때만 true(예: 사망자 집계, 참사). 공격·타격·제재처럼 경제·안보 영향이 중심이면 부상자가 언급돼도 false.
9. korea: 한국 경제·안보와 실제 연결이 있을 때만 한두 문장. 없으면 빈 문자열.
10. facts: 숫자와 고유명사의 근거. src는 '매체 p.쪽' 형식(예: "FT p.1", "NYT B2"). quote는 원문 영어 짧은 인용(있을 때만).
11. stance: critical(비판), alarm(경고·우려), neutral(중립 전달), supportive(옹호).
12. numberClash: 매체 간 같은 수치가 다르게 보도된 경우만 설명. 없으면 빈 문자열.
13. evolutionStage/Steps: 어제 카드 목록에 이어지는 이야기면 단계(2 또는 3)와 단계별 한 줄 요약(과거→오늘). 아니면 0과 빈 배열.
14. id: 영문 소문자-하이픈 슬러그, 덱 안에서 유일.
15. packArt: 카드가 있는 각 category마다, 그날 그 분야 핵심 주제를 상징하는 추상 이미지 모티프를 영어 한 문장으로(사람 얼굴·로고·글자·국기·실제 인물 없음).
"""


def build_cards(cli: httpx.Client, summaries: list[dict], yesterday: list[str], existing: list[dict]) -> dict:
    parts = [{"text": f"어제 덱의 카드 제목: {json.dumps(yesterday, ensure_ascii=False)}"}]
    if existing:  # same-day rebuild: keep ids stable so readers keep what they read and kept
        parts.append({"text": "오늘 이미 만든 카드(id, 제목). 같은 이야기면 반드시 같은 id를 다시 쓴다: " + json.dumps(existing, ensure_ascii=False)})
    for s in summaries:
        parts.append({"text": f"=== {s['outlet']} | 발행일 {s['pub_date']} | {s['format']} ===\n{s['text']}"})
    payload = {
        "system_instruction": {"parts": [{"text": SYSTEM}]},
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 32768, "responseMimeType": "application/json",
                             "responseSchema": CARD_SCHEMA, "thinkingConfig": {"thinkingBudget": 4096}},
    }
    js = _post(cli, TEXT_MODEL, payload)
    usage = js.get("usageMetadata", {})
    print(f"text model {TEXT_MODEL}: prompt {usage.get('promptTokenCount')} out {usage.get('candidatesTokenCount')} "
          f"thinking {usage.get('thoughtsTokenCount')}", flush=True)
    return json.loads(_text(js))


def pack_image(cli: httpx.Client, category: str, motif: str, out: Path) -> bool:
    prompt = (f"Abstract collectible trading-card pack artwork for the {CATEGORIES[category]} ({category}) news of the day. "
              f"Motif: {motif}. Deep obsidian black background, a single luminous subject, holographic iridescent foil "
              "highlights, fine etched lines, cinematic rim light, minimal and premium. No text, no letters, no logos, "
              "no flags, no faces, no real people. Portrait composition.")
    payload = {"contents": [{"role": "user", "parts": [{"text": prompt}]}],
               "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "2:3"}}}
    try:
        js = _post(cli, IMAGE_MODEL, payload)
    except RuntimeError as e:
        print(f"pack art {category}: {e}", flush=True)
        return False
    for p in ((js.get("candidates") or [{}])[0].get("content") or {}).get("parts") or []:
        data = (p.get("inlineData") or p.get("inline_data") or {}).get("data")
        if data:
            pix = fitz.Pixmap(base64.b64decode(data))
            while pix.width > 720:
                pix.shrink(1)
            if pix.alpha:
                pix = fitz.Pixmap(pix, 0)
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(pix.tobytes("jpeg", jpg_quality=78))
            return True
    print(f"pack art {category}: no image in response", flush=True)
    return False

# ------------------------------------------------------------------ output

def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:48] or "card"


def normalise(raw: dict, edition: date) -> list[dict]:
    seen, cards = set(), []
    legend = 0
    for c in raw.get("cards", []):
        cid = slug(c.get("id") or c.get("title", ""))
        while cid in seen:
            cid += "-2"
        seen.add(cid)
        if c.get("rarity") == "legendary":
            legend += 1
            if legend > 2:
                c["rarity"] = "holo"
        card = {
            "id": cid, "topic": c["topic"], "title": c["title"], "hook": c["hook"],
            "figure": c["figure"], "figureLabel": c["figureLabel"], "category": c["category"],
            "rarity": c["rarity"], "types": [t for t in c.get("types", []) if t in TYPES] or ["politics"],
            "country": {"code": c["country"]["code"].upper()[:2], "name": c["country"]["name"]},
            "location": c["location"], "bullets": c["bullets"], "facts": c["facts"], "perspectives": c["perspectives"],
        }
        if c.get("solemn"): card["solemn"] = True
        if c.get("korea"): card["korea"] = c["korea"]
        if c.get("numberClash"): card["numberClash"] = c["numberClash"]
        if c.get("evolutionStage", 0) >= 2 and c.get("evolutionSteps"):
            card["evolution"] = {"stage": min(3, c["evolutionStage"]), "steps": c["evolutionSteps"]}
        cards.append(card)
    return cards


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", help="edition date (default: today, KST)")
    ap.add_argument("--days", type=int, default=1, help="also include papers dated this many days earlier")
    ap.add_argument("--art", action="store_true", help="also generate abstract pack art (off: packs are drawn as gradients)")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", action="store_true", help="rebuild even if the inputs did not change")
    a = ap.parse_args()

    edition = date.fromisoformat(a.date) if a.date else datetime.now(KST).date()
    summaries = load_summaries(edition, a.days)
    if not summaries:
        print(f"no summaries dated {edition - timedelta(days=a.days)}..{edition}; nothing to build", flush=True)
        return 2
    fingerprint = hashlib.sha256("|".join(sorted(f"{s['file']}:{len(s['text'])}" for s in summaries)).encode()).hexdigest()[:16]
    deck_path = SITE / "decks" / f"{edition.isoformat()}.json"
    if deck_path.exists() and not a.force:
        try:
            if json.loads(deck_path.read_text(encoding="utf-8")).get("sourceHash") == fingerprint:
                print(f"edition {edition}: inputs unchanged ({fingerprint}); nothing to rebuild", flush=True)
                return 3
        except ValueError:
            pass
    print(f"edition {edition}: {len(summaries)} summaries: " + ", ".join(f"{s['outlet']} {s['pub_date']} ({s['format']})" for s in summaries), flush=True)

    with httpx.Client(timeout=httpx.Timeout(connect=30, read=600, write=120, pool=30)) as cli:
        existing = []
        if deck_path.exists():
            try:
                existing = [{"id": c["id"], "title": c["title"]} for c in json.loads(deck_path.read_text(encoding="utf-8")).get("cards", [])]
            except (ValueError, KeyError):
                existing = []
        raw = build_cards(cli, summaries, previous_titles(edition), existing)
        cards = normalise(raw, edition)
        outlets = sorted({s["outlet"] for s in summaries})
        packs = []
        for cat, label in CATEGORIES.items():
            n = sum(1 for c in cards if c["category"] == cat)
            if not n:
                continue
            pack = {"category": cat, "label": label, "count": n}
            motif = next((p["motif"] for p in raw.get("packArt", []) if p.get("category") == cat), "")
            rel = f"packs/{edition.isoformat()}/{cat}.jpg"
            if (SITE / rel).exists():          # one image per category per day: later runs reuse it
                pack["art"] = "/" + rel
            elif a.art and not a.dry_run and motif and pack_image(cli, cat, motif, SITE / rel):
                pack["art"] = "/" + rel
            packs.append(pack)

    deck = {
        "date": edition.isoformat(),
        "editionNote": f"{', '.join(outlets)} 지면 요약으로 만든 덱",
        "generatedAt": datetime.now(KST).isoformat(timespec="seconds"),
        "sourceHash": fingerprint,
        "sources": [{"outlet": s["outlet"], "pubDate": s["pub_date"], "format": s["format"]} for s in summaries],
        "packs": packs,
        "cards": cards,
    }
    print(f"{len(cards)} cards in {len(packs)} packs: " + ", ".join(f"{p['label']} {p['count']}" for p in packs), flush=True)
    if a.dry_run:
        print(json.dumps(deck, ensure_ascii=False, indent=1)[:3000])
        return 0
    (SITE / "decks").mkdir(parents=True, exist_ok=True)
    (SITE / "decks" / f"{edition.isoformat()}.json").write_text(json.dumps(deck, ensure_ascii=False, indent=1), encoding="utf-8")
    latest = SITE / "decks" / "latest.json"
    cur = json.loads(latest.read_text()) if latest.exists() else {}
    if cur.get("date", "") <= edition.isoformat():
        latest.write_text(json.dumps({"date": edition.isoformat()}), encoding="utf-8")
    dates = sorted({p.stem for p in (SITE / "decks").glob("20??-??-??.json")}, reverse=True)
    (SITE / "decks" / "index.json").write_text(json.dumps({"dates": dates}), encoding="utf-8")
    print(f"wrote decks/{edition.isoformat()}.json ({len(dates)} editions in index)", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())

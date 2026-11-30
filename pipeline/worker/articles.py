"""Stage 2: OCR lines -> blocks -> articles -> whole-sentence extracts. Standard library only, no AI, no network.
articles.py CACHE_DIR [--budget 800] [--dump PAGE]"""
import argparse, collections, json, re, statistics as st
from pathlib import Path

tok = lambda s: round(len(s) / 4)
nums = lambda s: [n.strip(",") for n in re.findall(r"\d[\d,]*(?:\.\d+)?", s)]
OPEN = "[\"\u201c\u2018'A-Z$\u20ac\u00a3]"


def load(f):
    d = json.loads(Path(f).read_text(encoding="utf-8"))
    L = [dict(zip(("x0", "y0", "x1", "y1", "t", "c"), l)) for l in d["lines"] if l[4].strip() and l[5] >= .5]
    for l in L:
        l["h"], l["w"] = max(1, l["y1"] - l["y0"]), l["x1"] - l["x0"]
    return d["w"], d["h"], L


def blocks_of(L):
    """Stack lines into columns: same edge, small gap, similar height."""
    B = []
    for l in sorted(L, key=lambda l: (l["y0"], l["x0"])):
        best = None
        for b in B:
            p = b[-1]
            h = min(l["h"], p["h"])
            gap = l["y0"] - p["y1"]
            ov = min(p["x1"], l["x1"]) - max(p["x0"], l["x0"])
            if not .62 < l["h"] / p["h"] < 1.6 or not -.6 * h < gap < .75 * h or ov < .5 * min(l["w"], p["w"]):
                continue
            if abs(l["x0"] - p["x0"]) > 3 * h and abs(l["x1"] - p["x1"]) > 3 * h:
                continue
            if best is None or abs(gap) < best[0]:
                best = (abs(gap), b)
        if best:
            best[1].append(l)
        else:
            B.append([l])
    return B


VOCAB = set()      # compounds this paper prints with a hyphen mid-line, filled by learn()
FIRST = set("one two three four five six seven eight nine ten half mid long short high low well".split())
LAST = set("year month week day hour term based led owned backed made run level wide".split())


def learn(files):
    VOCAB.clear()
    for f in files:
        for l in load(f)[2]:
            VOCAB.update(re.findall(r"(?<![\w-])[a-z]+-[a-z]+(?![\w-])", l["t"].lower()))


def fix(s):
    """Letter O read inside a number: 1Obn -> 10bn."""
    return re.sub(r"(?<=\d)[Oo](?=\d|[Oo]|%|bn\b|mn\b|tn\b|,\d)|(?<=\d[Oo])[Oo](?=%|bn\b|mn\b|tn\b|\d)", "0", s)


def glue(parts):
    s = ""
    for t in parts:
        t = t.strip()
        m, n = re.search(r"([A-Za-z]*[a-z]|\d)-$", s), re.match(r"[a-z]+", t)
        if m and n:
            x, y = m.group(1).lower(), n.group()
            # 20-|page and two-|month keep the hyphen, indus-|try loses it
            s = s + t if x.isdigit() or f"{x}-{y}" in VOCAB or (x in FIRST and y in LAST) or (y in ("based", "owned", "backed") and len(x) > 3) else s[:-1] + t
        else:
            s = (s + " " + t).strip()
    return fix(re.sub(r"\s+", " ", s))


def classify(b, body):
    t = glue(l["t"] for l in b)
    n, words, h = len(t), t.split(), st.median(l["h"] for l in b)
    dig, alpha = sum(c.isdigit() for c in t) / max(1, n), sum(c.isalpha() for c in t) / max(1, n)
    prose = re.search(r"[a-z]{3,} [a-z]{2,} [a-z]{3,}", t)
    if n < 3 or (re.search(r"https?://|www\.|\u00a9|all rights reserved|subscri|non-?commercial use", t, re.I) and len(words) < 60):
        return "junk"
    if h > 1.45 * body and alpha > .45 and len(words) >= 2:
        return "head"
    if ((dig > .22 or alpha < .5) and not prose) or (h < .72 * body and dig > .12):
        return "table"
    if re.fullmatch(r"(?i).{0,60}\bpage\s+\w{1,4}\W*", t):
        return "ref"
    if re.match(r"(?i)by\s+[A-Z]", t) and len(words) < 18:
        return "byline"
    if len(words) >= 18 and len(b) >= 3 and re.search(r"[a-z][.,!?]", t):
        return "body"
    return "short"


def overlap(a, b):
    return min(a["x1"], b["x1"]) - max(a["x0"], b["x0"])


def articles(f):
    W, H, L = load(f)
    if not L:
        return [], {}
    body = st.median([l["h"] for l in L if len(l["t"]) > 18] or [l["h"] for l in L])
    B = []
    for b in blocks_of(L):
        B.append({"k": classify(b, body), "t": glue(l["t"] for l in b), "x0": min(l["x0"] for l in b), "x1": max(l["x1"] for l in b),
                  "y0": b[0]["y0"], "y1": b[-1]["y1"], "h": st.median(l["h"] for l in b)})
    # a short tail or first lines of a column belong to the body block they touch
    bodies = [b for b in B if b["k"] == "body"]
    for s in B:
        if s["k"] == "short" and len(s["t"].split()) >= 4 and s["h"] < 1.25 * body:
            near = [b for b in bodies if overlap(s, b) > .6 * (s["x1"] - s["x0"]) and min(abs(s["y0"] - b["y1"]), abs(b["y0"] - s["y1"])) < 2 * body]
            if near:
                s["k"] = "body"
    # index boxes ("NATIONAL A12-21", "... PAGE B1"): drop them and what sits under them in the same column
    for x in [b for b in B if re.match(r"[A-Z][A-Z &]{3,}\s+[A-D]\d+(-\d+)?\b", b["t"]) and b["y0"] > .6 * H]:
        for b in B:
            if b["y0"] >= x["y0"] - 2 and overlap(b, x) > .4 * min(b["x1"] - b["x0"], x["x1"] - x["x0"]):
                b["k"] = "index"
    for b in B:
        if b["k"] in ("body", "short") and re.search(r"\bPAGE [A-D]\d+\s*$", b["t"]) and len(b["t"].split()) < 60:
            b["k"] = "index"
    groups = []
    for b in B:                                     # masthead, photo credits and ear text are not headlines
        if b["k"] == "head" and (b["y1"] < .03 * H or (b["h"] > 6 * body and b["y1"] < .09 * H) or re.fullmatch(r"[A-Z .,'/&—-]+/[A-Z .,'&]+", b["t"])
                                 or re.search(r"WALL STREET JOURNAL|FINANCIAL TIMES|The New York Times|News Corp|^INTERNATIONAL EDITION", b["t"])):
            b["k"] = "junk"
    for h in sorted((b for b in B if b["k"] == "head"), key=lambda b: (b["y0"], b["x0"])):
        for g in groups:
            if -.3 * h["h"] < h["y0"] - g["y1"] < .8 * h["h"] and .8 < h["h"] / g["h"] < 1.25 and not g.get("done") and overlap(g, h) > .4 * min(g["x1"] - g["x0"], h["x1"] - h["x0"]):
                g["t"] += " " + h["t"]
                g["x0"], g["x1"] = min(g["x0"], h["x0"]), max(g["x1"], h["x1"])
                g["y1"], g["h"] = max(g["y1"], h["y1"]), max(g["h"], h["h"])
                break
        else:
            groups.append({**h, "body": []})
    # a deck line directly under a bigger headline is part of it, not a new story
    for g in sorted(groups, key=lambda g: -g["h"]):
        for s in list(groups):
            if s is not g and s in groups and g in groups and s["h"] < .8 * g["h"] and 0 <= s["y0"] - g["y1"] + 2 < 1.6 * g["h"] and overlap(g, s) > .9 * (s["x1"] - s["x0"]) and (s["x1"] - s["x0"]) > .6 * (g["x1"] - g["x0"]):
                g["t"] += " | " + s["t"]
                g["y1"] = max(g["y1"], s["y1"])
                groups.remove(s)
    orphan = {"t": "(no headline)", "h": body, "body": []}
    for b in B:
        if b["k"] != "body":
            continue
        bw = b["x1"] - b["x0"]
        c = [(b["y0"] - g["y1"], g) for g in groups if g["y0"] < b["y0"] and overlap(b, g) > .35 * bw]

        def cost(dg):
            d, g = dg
            # a pull quote inside one column must not steal the rest of that column
            quote = g["h"] < 1.9 * body and g["x1"] - g["x0"] < 1.15 * bw and any(o["h"] > 1.5 * g["h"] for _, o in c)
            return d + (.3 * H if quote else 0)
        first = not any(o is not b and o["k"] == "body" and overlap(o, b) > .5 * bw and 0 <= b["y0"] - o["y0"] for o in B)
        if re.match(r"(?i)briefing|what'?s news|[▶◆]", b["t"]):
            g = {"t": "Briefing", "h": 1.4 * body, "x0": b["x0"], "x1": b["x1"], "y0": b["y0"], "y1": b["y0"], "body": []}
            groups.append(g)
        elif c:
            g = min(c, key=cost)[1]
        else:
            near = [g for g in groups if abs(g["y0"] - b["y0"]) < .12 * H]
            g = min(near, key=lambda g: min(abs(g["x1"] - b["x0"]), abs(b["x1"] - g["x0"]))) if near else orphan
        g["body"].append(b)
    out = []
    for g in groups + [orphan]:
        cols = []
        for b in sorted(g["body"], key=lambda b: b["x0"]):
            if cols and b["x0"] - cols[-1][0]["x0"] < .5 * (b["x1"] - b["x0"]):
                cols[-1].append(b)
            else:
                cols.append([b])
        txt = glue(b["t"] for c in cols for b in sorted(c, key=lambda b: b["y0"]))
        n = len(txt.split())
        ad = n < 220 and re.search(r"(?i)\b(advertisement|shop now|visit us|call (us|now)|terms (and|&) conditions|offer ends|book now|member fdic)\b", txt)
        if n >= 25 and not ad:
            out.append({"head": g["t"], "size": g["h"] / body, "text": txt, "words": n})
    return out, dict(collections.Counter(b["k"] for b in B))


def sents(t):
    t = re.sub(r"\b(Mr|Ms|Dr|Mrs|Inc|Co|Corp|No|Sen|Gov|Gen|St|vs|U\.S)\. ", "\\1.\u0001", t)
    return [s.replace("\u0001", " ").strip() for s in re.split(r"(?<=[.!?\"\u201d])\s+(?=" + OPEN + ")", t)
            if len(s.split()) > 3 and not re.search(r"\.{4,}|(?i:please turn to page|continued on page|continued from page)|[A-Z]\d{1,2},\d", s)]


HARD = r"[$\u20ac\u00a3\u00a5]\s?\d|\d[\d,.]*\s?(?:%|per cent|percent|basis points|million|billion|trillion|bn\b|mn\b|tn\b)"


def score(s, i):
    v = (3.0, 2.0, 1.0)[i] if i < 3 else 0
    v += 1.3 * min(3, len(re.findall(HARD, s))) + .4 * min(3, len(nums(s)))
    v += .2 * min(5, len(re.findall(r"(?<=[a-z,] )[A-Z][a-z]+", s)))
    v += .4 if re.search(r"\b(said|announced|plans?|will|agreed|ruled|approved|warned)\b", s) else 0
    return v - (.8 if s[0] in "\"\u201c\u2018" else 0) - (1 if len(s) > 420 else 0)


def extract(arts, total):
    """Share `total` tokens by headline size and length. Sentences are kept whole or not at all, in order."""
    w = [max(.5, min(a["size"], 4)) * a["words"] ** .5 for a in arts]
    out, spare = [], 0
    for a, x in zip(arts, w):
        S = sents(a["text"])
        cap = total * x / sum(w) - tok(a["head"]) - 3 + spare
        keep, used = set(), 0
        order = sorted(range(len(S)), key=lambda i: -score(S[i], i) / (12 + tok(S[i])) ** .6)
        for i in [0] * bool(S) + order:
            if i not in keep and used + tok(S[i]) + 1 <= cap:
                keep.add(i)
                used += tok(S[i]) + 1
        spare = max(0, cap - used)
        if keep:
            out.append({"head": a["head"], "page": a["page"], "sents": [S[i] for i in sorted(keep)], "cut": len(S) - len(keep)})
    return out


def render(E):
    return "\n".join(f"#p{e['page']} {e['head']}\n" + " ".join(e["sents"]) for e in E)


def kept(truth, got):
    a, b = collections.Counter(truth), collections.Counter(got)
    return 100 * sum(min(n, b[k]) for k, n in a.items()) / max(1, sum(a.values()))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("dir")
    ap.add_argument("--budget", type=int, default=800)
    ap.add_argument("--dump", type=int)
    a = ap.parse_args()
    learn(sorted(Path(a.dir).glob("p??.json")))
    A, tr, raw, pages, skip, sec = [], "", 0, 0, [], 0
    for f in sorted(Path(a.dir).glob("p??.json")):
        n, pages = int(f.stem[1:]), pages + 1
        arts, kinds = articles(f)
        raw += tok(" ".join(l["t"] for l in load(f)[2]))
        sec += json.loads(f.read_text(encoding="utf-8"))["sec"]
        for x in arts:
            x["page"] = n
        t = f.with_suffix(".truth.txt")
        tr += " " + t.read_text(encoding="utf-8") if t.exists() else ""
        if not arts:
            skip.append(n)
        A += arts
        if a.dump == n:
            for e in extract(arts, a.budget):
                print(f"## {e['head']}  [cut {e['cut']}]\n" + " ".join(e["sents"]))
            print(kinds)
    text = " ".join(x["text"] for x in A)
    print(Path(a.dir).name, f"pages={pages} articles={len(A)} no_article_pages={skip} raw_tok={raw} article_tok={tok(text)} ocr_sec={sec:.0f}")
    low = lambda s: re.findall(r"[a-z]{3,}", s.lower())
    def ctx(s):
        """money/% figures with the words around them: the same number elsewhere does not count"""
        w = re.findall(r"[$€£]?\d[\d,.]*%?|[A-Za-z]+", s.lower())
        return [(w[i - 1][:6], w[i].rstrip(".,"), w[i + 1][:6]) for i in range(1, len(w) - 1) if re.match(r"[$€£]\d|\d.*%$", w[i])]
    def shing(s):
        w = low(s)
        return [tuple(w[i:i + 5]) for i in range(len(w) - 4)]
    glueT = lambda s: re.sub(r"([a-z])- ([a-z])", r"\1\2", s)
    hard = lambda s: re.findall(r"[$\u20ac\u00a3]\s?\d[\d,.]*\d|\d[\d,.]*%", s)
    tr = glueT(tr)
    if tr:
        rawt = glueT(" ".join(l["t"] for f in sorted(Path(a.dir).glob("p??.json")) for b in blocks_of(load(f)[2]) for l in b))
        print(f"  strict (OCR blocks, no filter): phrases {kept(shing(tr), shing(rawt)):.1f}% money/% in context {kept(ctx(tr), ctx(rawt)):.1f}%")
        print(f"  strict (article stage): phrases {kept(shing(tr), shing(text)):.1f}% money/% in context {kept(ctx(tr), ctx(text)):.1f}%  truth figures {len(ctx(tr))}")
        print(f"  article stage: body words kept {kept(low(tr), low(text)):.1f}% precision {kept(low(text), low(tr)):.1f}% numbers {kept(nums(tr), nums(text)):.1f}% money/% {kept(hard(tr), hard(text)):.1f}%")
    for b in (300, 500, 800, 1200, 1600):
        s = render(extract(A, b * pages))
        print(f"  budget {b}/page -> {tok(s)} tok ({tok(s) / pages:.0f}/page)" + (f"  numbers {kept(nums(tr), nums(s)):.0f}%  money/% loose {kept(hard(tr), hard(s)):.0f}% strict {kept(ctx(tr), ctx(s)):.0f}%" if tr else ""))

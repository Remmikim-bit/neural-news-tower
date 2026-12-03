"""Break worker.py / publish.py / edition.py on purpose: every break must fail the suite."""
import subprocess, sys
from pathlib import Path
run = lambda: max(abs(subprocess.run([sys.executable, t], capture_output=True, timeout=170).returncode) for t in ("test_edition.py", "test_worker.py", "test_review.py"))
assert run() == 0, "suite must pass first"
B = [("worker.py", a, b) for a, b in [("for update skip locked limit 1", "limit 1"), ("on conflict (sha256) do nothing returning id", "on conflict (sha256) do update set filename = excluded.filename returning id"),
 ("if not 1 <= count <= 200:", "if False:"), ("n, refused = home, 0", "n, refused = 0, 0"), ("if time.time() < self.rest.get(label, 0):", "if False:"), ("for model in sorted(self.models,", "for model in sorted(self.models[:1],"), ("m != last or time.time() > until)", "0)"), ("key=lambda m: m != last or time.time() > until", "key=lambda m: m != last"), ("if status in (429, 401, 403):", "if status:"), ("refused == len(self.models)", "refused"), ("    if not stories:", "    if True:"),
 ('if not (CACHE / f"{name}_s" / "done").exists():', "if True:"), ("status = 'queued' and next_try <= now()", "status = 'queued'"), ("if not cards:\n        raise", "if False:\n        raise"),
 ("export(conn, p[\"edition\"])\n", "pass\n"), ("24 if busy else 3", "99"), ("raise T.Busy(", "raise RuntimeError("), ("d < today - timedelta(days=2)", "False"), ('p.replace(bad / p.name)', "pass"),
 ("call, today, recent_issues(conn, paper), story_history(conn, paper))\n    if not cards", "call, (), recent_issues(conn, paper), story_history(conn, paper))\n    if not cards"), ('cards where edition = %s and paper_id <> %s and', 'cards where edition <> %s and paper_id <> %s and')]]
B += [("publish.py", "    for p, b in files:\n        if p.read_bytes() == b:", "    for p, b in []:\n        if p.read_bytes() == b:"), ("publish.py", 'if old and len(deck["cards"]) == len(old["cards"]):', "if False:"), ("publish.py", 'f"deck: {added} cards added")\n        git("push", "-q", "origin", "HEAD:main")', 'f"deck: {added} cards added")\n        pass'), ("publish.py", '"breaking: desk review")\n    git("push", "-q", "origin", "HEAD:main")', '"breaking: desk review")\n    pass'),
 ("publish.py", "E.merge_deck(deck, [", "E.merge_deck(None, ["), ("edition.py", '["outlet"] != outlet), None)', '["outlet"]), None)'), ("edition.py", 'if c["id"] == raw["same"] and', "if"), ("edition.py", "            except T.Busy:\n                raise\n", "")]
B += [("edition.py", a, b) for a, b in [("if any(QUOTED.search(text(k))", "if False and any(QUOTED.search(text(k))"), (" and not QUOTED.search(b)]", "]"),
 ('"facts": [],', '"facts": [{"text": "", "quote": art["sents"][0], "src": outlet}],'), ("QUOTED.search(b)][:2]", "QUOTED.search(b)]")]]
B += [("worker.py", "edition between %s::date - 14 and %s::date order", "edition between %s::date - 999 and %s::date order"), ("worker.py", "- 14 and %s::date order", "- 14 and %s::date + 99 order"), ("worker.py", "        seen.pop(r[\"k\"], None)\n", ""),
 ("worker.py", "today, recent_issues(conn, paper), story_history(conn, paper))", "today)"), ("worker.py", "seen.items()))[:40]", "seen.items()))"), ("worker.py", "storyline' and paper_id <> %s", "storyline' and paper_id >= 0 * %s"),
 ("edition.py", 'key = twin.get("storyline") if twin else None', "key = None"), ("edition.py", ' in dict(known) else', ' in () else'), ("edition.py", "len(key) <= 60", "True"), ("edition.py", "            if known:\n", "            if False:\n")]
B += [("worker.py", "%s::date - 14 and %s::date - 1", "%s::date - 14 and %s::date"), ("worker.py", ", recent_issues(conn, paper), story_history(conn, paper))", ", recent_issues(conn, paper))"),
 ("edition.py", "if d < day][-2:]", "][-2:]"), ("edition.py", "if bad or QUOTED.search(take) or len(take) > 80:", "if False:"), ("edition.py", "stance if stance in STANCES else", "stance or"),
 ("edition.py", "to_card(art, raw, att, outlet, day, today, known, history)", "to_card(art, raw, att, outlet, day, today, known)")]
B += [("filename.py", a, b) for a, b in [("(?<=[\\s_-])(", "(?<=_)("), ("(?:st|nd|rd|th)?[\\s_.-]+\" + MONTH", "[\\s_.-]+\" + MONTH"), ("today.year - 1, ", ""), (", today.year + 1)", ")"), ("                continue\n", "                break\n"),
 ("stem.translate(SUP)", "stem"), (r"\s*\(\d{1,2}\)$", "$^"), ("wednes|thurs|fri|satur", "x")]] + [("worker.py", r"\bwapo\b|", "")]
B += [("review.py", a, b) for a, b in [('a["card"] if a.get("card") in known else ""', 'a.get("card", "")'), ('and heads[n]["title"] not in out', ''), ('if finish == "MAX_TOKENS":', 'if False:'),
 ('or (not links[h["title"]]["card"] and links[h["title"]]["deck"] != deck)', ''), ('v["at"] > now_ms - 2 * DAY_MS', 'True'), ('stamp if verdicts else', 'stamp if True else'), ('link.startswith("https://news.google.com/") and ', '')]]
ok = 0
for f, a, b in B:
    s = Path(f).read_text(encoding="utf-8")
    assert s.count(a) == 1, (f, s.count(a), a)
    Path(f).write_text(s.replace(a, b), encoding="utf-8")
    try:
        try: r = run()
        except subprocess.TimeoutExpired: r = 1
    finally:
        Path(f).write_text(s, encoding="utf-8")
    ok += r != 0
    if not r: print("NOT CAUGHT", f, a[:60])
print("breaks caught", ok, "of", len(B))

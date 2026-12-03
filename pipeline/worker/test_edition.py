import copy
import json
import tempfile
import unittest
from pathlib import Path

import edition as E

U, DAY = {"total": 10}, "2026-11-26"
ARTS = [{"id": f"ft-0{k}-1", "paper": "ft", "page": k, "head": f"Head {w}", "words": 9, "sents": s} for k, w, s in
        ((1, "one", ["Sales rose 5% to $1,200mn."]), (2, "two", ["Rates fell."]), (3, "three", ["It cut 40 jobs."]))]


def raw(i, **kw):
    return {"id": i, "title": "제목", "hook": "요약", "figure": "핵심", "figureLabel": "값", "storyline": "", "same": "", "category": "economy",
            "country": {"code": "us", "name": "미국"}, "location": {"name": "뉴욕", "lat": 40, "lng": -74}, "bullets": ["본문"], **kw}


def fake(*answers):
    it, bodies = iter(answers), []

    def call(system, text, schema):
        bodies.append(text)
        x = next(it)
        if isinstance(x, Exception):
            raise x
        return x if isinstance(x, tuple) else (json.dumps(x), "STOP", U)
    call.bodies = bodies
    return call


def write(*answers, stories=("ft-01-1",)):
    return E.write_cards(ARTS, [(s, "B") for s in stories], "FT", DAY, fake(*answers))


class Case(unittest.TestCase):
    def test_choose_keeps_only_real_ids_once(self):
        c = fake({"stories": [{"id": "ft-99-1", "attention": "R"}, {"id": "ft-01-1", "attention": "R"}, {"id": "ft-01-1", "attention": "A"}, {"id": "ft-02-1", "attention": "Z"}]})
        self.assertEqual(E.choose(ARTS, "x", c, 5)[0], [("ft-01-1", "R"), ("ft-02-1", "C")])

    def test_choose_limit_and_bad_answers(self):
        s = {"stories": [{"id": a["id"], "attention": "B"} for a in ARTS]}
        self.assertEqual(len(E.choose(ARTS, "x", fake(s), 2)[0]), 2)
        for x in ({"stories": []}, (json.dumps(s), "MAX_TOKENS", U)):
            with self.assertRaises(ValueError):
                E.choose(ARTS, "x", fake(x), 2)

    def test_good_card(self):
        cards, held, tok = write([raw("ft-01-1", bullets=["5% 증가"], storyline="a-b")])
        c = cards[0]
        self.assertEqual((held, tok, c["id"], c["rarity"], c["storyline"], c["country"]["code"]), ([], 10, "2026-11-26-ft-01-1", "rare", "a-b", "US"))
        self.assertNotIn("Sales rose", json.dumps(c))
        self.assertEqual(c["facts"], [])

    def test_quotes_never_reach_the_card(self):
        for q in ("의장은 “금리를 더 내릴 준비가 되어 있다”고 말했다", '"금리를 더 내릴 준비가 되어 있다"', "‘금리를 더 내릴 준비가 되어 있다’", "「금리를 더 내릴 준비가 되어 있다」", "The bank said that it would cut rates again soon"):
            cards, held, _ = write([raw("ft-01-1", bullets=[q, "본문"])])
            self.assertEqual((cards[0]["bullets"], len(held)), (["본문"], 1), q)
            for k in ("title", "hook", "figureLabel"):
                self.assertEqual(write([raw("ft-01-1", **{k: q})], [raw("ft-01-1")])[0][0]["hook"], "요약", (k, q))   # asked again
                self.assertEqual(write([raw("ft-01-1", **{k: q})], [raw("ft-01-1", **{k: q})])[0], [], (k, q))
        for fine in ("‘빅쇼트’ 재조명", "미국 '셧다운' 종료", "Financial Times Alphaville 보도"):
            self.assertEqual(write([raw("ft-01-1", hook=fine)])[0][0]["hook"], fine)

    def test_a_story_keeps_its_name(self):
        name = lambda key, known=(), **kw: E.write_cards(ARTS, [("ft-01-1", "B")], "FT", DAY, fake([raw("ft-01-1", storyline=key, **kw)]), known=known)[0][0].get("storyline")
        self.assertEqual(name("spain-election-2027"), "spain-election")
        self.assertEqual(name("2027-spain-election"), "2027-spain-election")
        self.assertEqual(name("spain-election-2027", [("spain-election-2027", "제목")]), "spain-election-2027")   # an old name is kept as it is
        self.assertEqual(name("g20-2026-summit"), "g20-summit")
        for bad in ("", "-", "Spain", "스페인", "a--b", "x" * 61):
            self.assertIsNone(name(bad), bad)
        twin = {"id": "t", "title": "제목", "storyline": "from-the-twin", "perspectives": [{"outlet": "NYT"}]}
        for today, same, want in (([twin], "t", "from-the-twin"), ([twin], "", "own"), ([{**twin, "storyline": ""}], "t", "own")):
            c = E.write_cards(ARTS, [("ft-01-1", "B")], "FT", DAY, fake([raw("ft-01-1", storyline="own", same=same)]), today)[0][0]
            self.assertEqual(c["storyline"], want)

    def test_known_names_are_shown(self):
        sent = []
        def call(system, text, schema):
            sent.append(text)
            return json.dumps([raw("ft-01-1")]), "STOP", {"total": 1}
        E.write_cards(ARTS, [("ft-01-1", "B")], "FT", DAY, call, known=[("haiti-gangs", "아이티")])
        E.write_cards(ARTS, [("ft-01-1", "B")], "FT", DAY, call)
        self.assertIn("\n\n지난 이슈:\nhaiti-gangs 아이티", sent[0])
        self.assertNotIn("지난 이슈", sent[1])

    def test_each_paper_gets_its_view(self):
        view = lambda **kw: write([raw("ft-01-1", **kw)])
        cards, held, _ = view(take="인력 감축보다 수익성 회복을 강조", stance="supportive")
        self.assertEqual((cards[0]["perspectives"], held), ([{"outlet": "FT", "label": "", "stance": "supportive", "take": "인력 감축보다 수익성 회복을 강조"}], []))
        self.assertEqual(view(take="성장 둔화를 경고", stance="angry")[0][0]["perspectives"][0]["stance"], "neutral")
        self.assertEqual(view()[0][0]["perspectives"][0], {"outlet": "FT", "label": "", "stance": "neutral", "take": ""})   # older answers
        for bad in ("매출 99% 급증에 주목", "'We will not back down from this fight' 강조", "가" * 81):
            cards, held, _ = view(take=bad, stance="alarm")
            self.assertEqual((cards[0]["perspectives"][0]["take"], cards[0]["perspectives"][0]["stance"], len(held)), ("", "neutral", 1), bad)

    def test_story_so_far_comes_from_published_days(self):
        history = {"spain-election": [("2026-11-20", "첫 소식"), ("2026-11-24", "둘째"), ("2026-11-25", "셋째"), ("2026-11-26", "같은 날")]}
        card = lambda key, h=history: E.write_cards(ARTS, [("ft-01-1", "B")], "FT", DAY, fake([raw("ft-01-1", storyline=key)]), history=h)[0][0]
        self.assertEqual(card("spain-election")["evolution"], {"stage": 3, "steps": ["11월 24일 둘째", "11월 25일 셋째", "11월 26일 제목"]})
        self.assertEqual(card("spain-election", {"spain-election": [("2026-11-26", "같은 날")]}).get("evolution"), None)
        for key in ("new-story", ""):
            self.assertNotIn("evolution", card(key))
        self.assertNotIn("evolution", write([raw("ft-01-1", storyline="spain-election")])[0][0])   # no history given

    def test_at_most_two_lines(self):
        self.assertEqual(write([raw("ft-01-1", bullets=["가", "나", "다"])])[0][0]["bullets"], ["가", "나"])

    def test_wrong_numbers_never_reach_the_card(self):
        cards, held, _ = write([raw("ft-01-1", bullets=["6% 증가", "5% 증가"])])
        self.assertEqual((cards[0]["bullets"], cards[0]["facts"], len(held)), (["5% 증가"], [], 1))
        for k in ("title", "hook", "figure"):
            cards, held, _ = write([raw("ft-01-1", **{k: "99%"})])
            self.assertEqual((cards, len(held)), ([], 1), k)

    def test_outlet_without_an_invented_view(self):
        self.assertEqual(write([raw("ft-01-1")])[0][0]["perspectives"], [{"outlet": "FT", "label": "", "stance": "neutral", "take": ""}])

    def test_list_rows_are_headlines(self):
        self.assertEqual(E.short("ft-01-1 Big news | Deck line | First sentence (9w)"), "ft-01-1 Big news")
        self.assertEqual(E.short("ft-08-4 (no headline) | Gold fell. (500w)"), "ft-08-4 Gold fell. (500w)")
        self.assertEqual((E.short("## ft"), len(E.short("ft-01-1 " + "x" * 300))), ("## ft", 90))

    def test_unusable_cards_are_held(self):
        for kw in ({"bullets": ["6%"]}, {"country": {"code": "USA", "name": "x"}}, {"location": {"name": "x", "lat": 91, "lng": 0}}, {"category": "x"}, {"title": " "}):
            cards, held, _ = write([raw("ft-01-1", **kw)])
            self.assertEqual((cards, bool(held)), ([], True), kw)

    def test_missing_is_asked_again_alone_then_reported(self):
        stories = ("ft-01-1", "ft-02-1")
        call = fake([raw("ft-02-1")], [raw("ft-01-1")])
        cards, held, _ = E.write_cards(ARTS, [(s, "B") for s in stories], "FT", DAY, call)
        self.assertEqual(([c["id"][-7:] for c in cards], held), (["ft-01-1", "ft-02-1"], []))
        self.assertNotIn("ft-02-1", call.bodies[1])
        self.assertEqual(len(write([raw("ft-02-1")], [], stories=stories)[1]), 1)

    def test_bad_answers_do_not_crash(self):
        for x in ({}, None, ["x"], [{}], [raw("ft-01-1", location=None)], [raw("ft-01-1", bullets=None)], ("{", "STOP", U), (json.dumps([raw("ft-01-1")])[:-30], "MAX_TOKENS", U), RuntimeError("503")):
            cards, held, _ = write(x, x)
            self.assertEqual((cards, len(held)), ([], 1), x)

    def test_output_limits_the_batch(self):
        arts = [{"id": f"ft-{k:02}-1", "paper": "ft", "page": k, "head": f"Head {k}", "words": 9, "sents": ["Rates fell."]} for k in range(1, 10)]
        ids = [a["id"] for a in arts]
        call = fake([raw(i) for i in ids[:7]], [raw(i) for i in ids[7:]])
        cards, held, _ = E.write_cards(arts, [(i, "B") for i in ids], "FT", DAY, call)
        self.assertEqual((len(cards), held, len(call.bodies)), (9, [], 2))
        self.assertEqual([[i for i in ids if f"=== {i} |" in b] for b in call.bodies], [ids[:7], ids[7:]])
        self.assertEqual(E.PER_CALL, 7)

    def test_cut_off_answer_keeps_finished_cards(self):
        stories = ("ft-01-1", "ft-02-1", "ft-03-1")
        full = json.dumps([raw("ft-01-1"), raw("ft-02-1"), raw("ft-03-1")], ensure_ascii=False)
        cut = full[:full.index('"ft-03-1"') + 30]          # third card cut in the middle
        call = fake((cut, "MAX_TOKENS", U), [raw("ft-03-1")])
        cards, held, _ = E.write_cards(ARTS, [(s, "B") for s in stories], "FT", DAY, call)
        self.assertEqual(([c["id"][-7:] for c in cards], held), (list(stories), []))
        self.assertNotIn("=== ft-01-1", call.bodies[1])
        self.assertNotIn("=== ft-02-1", call.bodies[1])
        self.assertIn("=== ft-03-1", call.bodies[1])
        self.assertEqual(E.partial(full), json.loads(full))
        self.assertEqual([E.partial(x) for x in ("", "{", '{"a": [1]}', "[", '[{"id": "x"}, {"id"')], [[], [], [], [], [{"id": "x"}]])

    def test_cut_off_twice_is_reported_as_such(self):
        cut = (json.dumps([raw("ft-01-1")])[:40], "MAX_TOKENS", U)
        cards, held, _ = E.write_cards(ARTS, [("ft-01-1", "B"), ("ft-02-1", "B")], "FT", DAY, fake(cut, cut))
        self.assertEqual((cards, held), ([], [("Head one", "not written (MAX_TOKENS)"), ("Head two", "not written (MAX_TOKENS)")]))

    def test_articles_are_never_mixed(self):
        cards, held, _ = write([raw("ft-01-1", bullets=["40명", "5%"]), raw("ft-03-1", bullets=["40명"])], stories=("ft-01-1", "ft-03-1"))
        self.assertEqual((cards[0]["bullets"], cards[0]["facts"], len(held)), (["5%"], [], 1))
        self.assertEqual(cards[1]["bullets"], ["40명"])

    def deck(self, n, att, start=0):
        return [{"id": f"c{k}", "attention": att, "rarity": E.RARITY[att]} for k in range(start, start + n)]

    def test_refill_only_adds(self):
        old = E.merge_deck(None, self.deck(2, "R"), "FT", DAY, "t1")
        before = copy.deepcopy(old)
        new = E.merge_deck(old, self.deck(3, "R", 1), "NYT", DAY, "t2")
        self.assertEqual(old, before)
        self.assertEqual(new["cards"][:2], before["cards"])
        self.assertEqual([c["attention"] for c in new["cards"]], ["R", "R", "A", "A"])
        self.assertEqual(new["editionNote"], "FT · NYT")
        self.assertEqual(E.merge_deck(new, self.deck(3, "R", 1), "NYT", DAY, "t3")["cards"], new["cards"])

    def test_tier_limits(self):
        got = "".join(c["attention"] for c in E.merge_deck(None, self.deck(9, "R"), "FT", DAY, "t")["cards"])
        self.assertEqual(got, "RRAAAAABB")

    def test_files(self):
        with tempfile.TemporaryDirectory() as t:
            p = Path(t)
            (p / "2026-11-28.json").write_text("{}")
            E.save_deck(p, E.merge_deck(None, [], "FT", DAY, "t"))
            self.assertEqual(json.loads((p / "latest.json").read_text()), {"date": "2026-11-28"})
            self.assertEqual(json.loads((p / "index.json").read_text())["dates"], ["2026-11-28", DAY])
            self.assertEqual(list(p.glob("*.tmp")), [])

    def test_md_lists_what_was_held(self):
        cards, held, _ = write([raw("ft-01-1", bullets=["6%", "5%"])])
        md = E.to_md(cards, held, "FT", DAY)
        self.assertIn("## [B] 제목", md)
        self.assertIn("확인 필요", md)

    def test_command_end_to_end(self):
        with tempfile.TemporaryDirectory() as t:
            arts = copy.deepcopy(ARTS)
            arts[0]["sents"] = [f"Filler sentence number {k} about the market." for k in range(200)]
            old = E.T.cmd_list

            def fake_list(dirs, out):
                (out / "candidates.txt").write_text("## ft\nft-01-1 Head | x\n-- unsure (x):\nft-02-1 Ad | y\n")
                return arts
            E.T.cmd_list = fake_list
            try:
                call = fake({"stories": [{"id": "ft-02-1", "attention": "R"}, {"id": "ft-01-1", "attention": "B"}]}, [raw("ft-01-1")])
                cards = E.main(["c", "--day", DAY, "--outlet", "FT", "--out", t], call)
            finally:
                E.T.cmd_list = old
            self.assertEqual([c["id"] for c in cards], [DAY + "-ft-01-1"])   # an unlisted id cannot be chosen
            self.assertEqual(call.bodies[0], "## ft\nft-01-1 Head")
            self.assertLess(len(call.bodies[1]), 2000)
            self.assertTrue((Path(t) / "decks" / (DAY + ".json")).exists() and (Path(t) / "summary.md").exists())


class Filenames(unittest.TestCase):
    def test_names_and_dates(self):
        from datetime import date
        import filename as F
        D = "2026-11-27"
        for fn, outlet, pub in [
            ("FT Asia ²⁷¹¹²⁰²⁶.pdf", "FT Asia", D), ("FT UK 271126.pdf", "FT UK", D), ("WSJ_2711.pdf", "WSJ", D), ("FT ME 27-11-2026.pdf", "FT ME", D),
            ("The Times UK-20261127.pdf", "The Times UK", D), ("The New York Times - Fri,_11_27_26.pdf", "The New York Times", D),
            ("Financial Times Europe - November 27, 2026.pdf", "Financial Times Europe", D), ("The-New-York-Times-International-November-27-2026.pdf", "The New York Times International", D),
            ("The Guardian Weekly 27 November 2026.pdf", "The Guardian Weekly", D), ("The-Times-UK-27-November-2026.pdf", "The Times UK", D), ("The Observer_27th_Nov_2026.pdf", "The Observer", D),
            ("The Observer Friday 27 November 2026 (1).pdf", "The Observer", D), ("The Sun 27 November 2026.pdf", "The Sun", D), ("WSJ Friday, November 27, 2026.pdf", "WSJ", D),
            ("NYT 2711.pdf", "NYT", D), ("NYT International 2711.pdf", "NYT International", D), ("WaPo 2711.pdf", "WaPo", D), ("NYT 2711 (2).pdf", "NYT", D),
            ("NYT 0112.pdf", "NYT", "2026-12-01"), ("NYT 3112.pdf", "NYT", "2026-12-31"), ("WSJ_2902.pdf", "WSJ 2902", None), ("The Economist 2026.pdf", "The Economist 2026", None),
            ("Le Monde.pdf", "Le Monde", None), ("Summary 1 2026.pdf", "Summary 1 2026", None), ("²⁷¹¹²⁰²⁶.pdf", "²⁷¹¹²⁰²⁶", D), ("FT 99999999 27112026.pdf", "FT 99999999", D), ("FT 99992026 27112026.pdf", "FT 99992026", D)]:
            self.assertEqual(F.parse_meta(fn, date(2026, 11, 27)), {"outlet": outlet, "pub_date": pub}, fn)
        self.assertEqual(F.parse_meta("NYT 3112.pdf", date(2027, 1, 2))["pub_date"], "2026-12-31")
        self.assertEqual(F.parse_meta("WSJ 0101.pdf", date(2026, 12, 31))["pub_date"], "2027-01-01")



class KoFigure(unittest.TestCase):
    """the big number reads in Korean; anything that would stay English is dropped rather than shown"""
    def test_cases(self):
        for raw, want in [("$20bn", "200억 달러"), ("€557M", "5억 5700만 유로"), ("$3.5T", "3조 5000억 달러"), ("$9.4 trillion", "9조 4000억 달러"),
                          ("$1.25bn", "12억 5000만 달러"), ("US$2bn", "20억 달러"), ("$3bn to $5bn", "30억~50억 달러"), ("1.5 million", "150만"),
                          ("2mn", "200만"), ("$3,485", "3,485달러"), ("90 percent", "90%"), ("4.7 per cent", "4.7%"), ("3 to 5 inches", "3~5인치"),
                          ("10,000 lbs", "10,000파운드"), ("400 people", "400명"), ("249-176", "249-176"), ("A7", "A7"), ("−4.7%", "−4.7%"),
                          ("700,000+", "700,000+"), ("1,000+마일", "1,000+마일"), ("2011년", "2011년"), ("Brent $80", ""), ("up to 5 days", "")]:
            self.assertEqual(E.ko_figure(raw), want, raw)


unittest.main()

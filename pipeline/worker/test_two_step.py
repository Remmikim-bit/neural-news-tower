import json, tempfile, unittest
from pathlib import Path
import articles as A, two_step as T

U = {"prompt": 100, "output": 50, "thinking": 0, "total": 150}


def art(i, *s):
    return {"id": i, "paper": "ft", "page": int(i.split("-")[1]), "head": "Head " + i, "words": 50, "sents": list(s)}


def e(i, *f, summ="ok"):
    return {"id": i, "summary": [summ], "facts": [{"claim": c, "s": n} for c, n in f]}


class Case(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.o = Path(self.t.name)
        (self.o / "articles.json").write_text(json.dumps([art("ft-01-1", "Sales rose 5% to $1,200mn.", "It said 3 firms lost."), art("ft-02-1", "Rates fell.")]))

    def tearDown(self):
        self.t.cleanup()

    def go(self, *answers, cap=99999):
        T.cmd_pick(self.o, "ft-01-1 ft-02-1")
        it, self.bodies = iter(answers), []

        def call(system, text, schema):
            self.bodies.append(text)
            x = next(it)
            if isinstance(x, Exception):
                raise x
            return x if isinstance(x, tuple) else (json.dumps({"articles": x}), "STOP", U)
        return T.run(self.o, call, cap)

    def status(self, *facts):
        return [f["status"] for f in self.go([e("ft-01-1", *facts), e("ft-02-1")])["articles"][0]["facts"]]

    def test_quote_is_taken_locally(self):
        d = self.go([e("ft-01-1", ("Up 5% to $1200mn", [1])), e("ft-02-1")])
        self.assertEqual(d["articles"][0]["facts"][0], {"claim": "Up 5% to $1200mn", "quote": "Sales rose 5% to $1,200mn.", "bad": [], "status": "OK"})

    def test_wrong_number(self):
        self.assertEqual(self.status(("Up 6%", [1])), ["NUMBER_NOT_IN_SOURCE"])

    def test_number_from_uncited_sentence(self):
        self.assertEqual(self.status(("Up 5%", [2])), ["NUMBER_NOT_IN_SOURCE"])

    def test_bad_sentence_numbers(self):
        self.assertEqual(self.status(("x", []), ("x", [99]), ("x", [0]), ("x", [-1]), ("x", [True])), ["NO_SOURCE"] * 5)

    def test_number_in_summary(self):
        d = self.go([e("ft-01-1", summ="rose 77%"), e("ft-02-1")])
        self.assertEqual(d["articles"][0]["warnings"][0]["bad"], ["77"])

    def test_omitted_article_is_asked_again_alone(self):
        d = self.go([e("ft-01-1")], [e("ft-02-1")])
        self.assertEqual(d["meta"]["missing"], [])
        self.assertNotIn("ft-01-1", self.bodies[1])

    def test_still_missing_is_reported(self):
        self.assertEqual(self.go([e("ft-01-1")], [])["meta"]["missing"], ["ft-02-1"])
        self.assertIn("NOT SUMMARIZED: ft-02-1", (self.o / "digest.md").read_text())

    def test_truncated_or_malformed(self):
        for x in ("{", "[]", "null", "{}", '{"articles":null}', '{"articles":["x"]}', '{"articles":[{"id":["a"],"summary":["x"]}]}', '{"articles":[{"id":"ft-01-1","summary":5}]}',
                  '{"articles":[{"id":"ft-01-1","summary":["x"],"facts":["y"]}]}'):
            self.assertEqual(len(self.go((x, "STOP", U), (x, "STOP", U))["meta"]["missing"]), 2, x)
        ok = json.dumps({"articles": [e("ft-01-1"), e("ft-02-1")]})
        self.assertEqual(len(self.go((ok, "MAX_TOKENS", U), (ok, "MAX_TOKENS", U))["meta"]["missing"]), 2)

    def test_invented_id_is_ignored(self):
        self.assertEqual([a["id"] for a in self.go([e("ft-09-9"), e("ft-01-1"), e("ft-02-1")])["articles"]], ["ft-01-1", "ft-02-1"])

    def test_network_error_retried(self):
        self.assertEqual(self.go(RuntimeError("503"), [e("ft-01-1"), e("ft-02-1")])["meta"]["missing"], [])

    def test_cap_stops_before_calling(self):
        d = self.go(cap=100)
        self.assertEqual((d["meta"]["calls"], len(d["meta"]["missing"])), (0, 2))

    def test_bad_selection_refused(self):
        for i in ("ft-01-1 ft-77-1", "ft-01-1, oops", "", "  "):
            with self.assertRaises(SystemExit):
                T.cmd_pick(self.o, i)

    def test_number_words(self):
        src = "after a two-month trial, Seven of one hundred, network"
        self.assertEqual(T.missing_nums("2 7", src), [])
        self.assertEqual(T.missing_nums("1 3 10 12", src), ["1", "3", "10", "12"])
        wsj = "She became the fourth member of the board. The firm came third place, the third-largest bank, in its Eighth year."
        self.assertEqual(T.missing_nums("4번째 위원, 3위, 3대 은행, 8년", wsj), [])
        self.assertEqual(T.missing_nums("20 15 12", "twenty fifteen twelfth"), [])
        # left out on purpose: first/second/one/hundred, fractions ("two-thirds" is not 3), longer words
        self.assertEqual(T.missing_nums("1 2 100 3 4", "at first, the second half, hundreds of, two-thirds, fourths, thirdly"), ["1", "100", "3", "4"])

    def test_text_repairs(self):
        A.VOCAB.clear()
        A.VOCAB.update({"rules-based", "fear-mongering"})
        self.assertEqual(A.glue(["a two-", "month indus-", "try \u20ac1Obn"]), "a two-month industry \u20ac10bn")
        self.assertEqual(A.glue(["can-", "cel a 20-", "page fear-", "mongering one-", "ness state-", "owned"]), "cancel a 20-page fear-mongering oneness state-owned")
        self.assertEqual(A.fix("Oslo 5 Ohio G7 1OO%"), "Oslo 5 Ohio G7 100%")


unittest.main()

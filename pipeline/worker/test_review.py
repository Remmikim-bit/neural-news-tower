"""No network, no AI: the feed parser, what is asked, and how answers are kept."""
import json
import unittest

import review as R

NOW = 1_796_216_400_000   # 2026-12-02 13:00 UTC
ITEM = '<item><title>{t}</title><link>{l}</link><pubDate>{d}</pubDate><source url="x">{s}</source></item>'


def feed(*rows):
    return "".join(ITEM.format(t=t, l=l, d=d, s=s) for t, l, d, s in rows)


class Feed(unittest.TestCase):
    def test_parse(self):
        got = R.parse(feed(
            ("A &amp; B - 연합뉴스", "https://news.google.com/a", "Wed, 02 Dec 2026 12:00:00 GMT", "연합뉴스"),
            ("다른 곳 - 연합뉴스", "javascript:alert(1)", "Wed, 02 Dec 2026 12:00:00 GMT", "연합뉴스"),
            ("하루 지남", "https://news.google.com/b", "Tue, 01 Dec 2026 11:00:00 GMT", "x"),
            ("시각 없음", "https://news.google.com/c", "", "x"),
            ("출처 A.B (C) - A.B (C)", "https://news.google.com/d", "Wed, 02 Dec 2026 11:00:00 GMT", "A.B (C)")), NOW)
        self.assertEqual([(h["title"], h["link"]) for h in got], [("A & B", "https://news.google.com/a"), ("출처 A.B (C)", "https://news.google.com/d")])


class Desk(unittest.TestCase):
    HEADS = [{"title": "L0", "link": "https://news.google.com/0", "at": NOW}, {"title": "L1", "link": "https://news.google.com/1", "at": NOW}, {"title": "L2", "link": "https://news.google.com/2", "at": NOW}]
    CARDS = [("c1", "김정은 중국 방문", "kim-china-visit"), ("c2", "포드 독일 생산 중단", "ford-germany")]

    def answer(self, rows, finish="STOP"):
        self.sent = []
        def call(system, text, schema):
            self.sent.append(text)
            return json.dumps(rows), finish, {}
        return R.ask(call, self.HEADS, self.CARDS)

    def test_only_known_cards_and_each_headline_once(self):
        got = self.answer([{"n": 0, "card": "c1"}, {"n": 1, "card": "made-up"}, {"n": 2, "card": "c2"}, {"n": 2, "card": ""}, {"n": 9, "card": "c1"}, {"n": "0", "card": "c2"}, "x"])
        self.assertEqual(got, {"L0": "c1", "L1": "", "L2": "c2"})
        self.assertIn("속보:\n0 L0\n1 L1", self.sent[0])
        self.assertIn("c2 | 포드 독일 생산 중단 | ford-germany", self.sent[0])

    def test_truncated_answer_is_not_kept(self):
        with self.assertRaises(ValueError):
            self.answer([], "MAX_TOKENS")

    def test_what_is_asked_again(self):
        old = {"links": {"L0": {"card": "c1", "at": NOW, "deck": "d1"}, "L1": {"card": "", "at": NOW, "deck": "d1"}}}
        self.assertEqual([h["title"] for h in R.due(old, self.HEADS, "d1")], ["L2"])
        self.assertEqual([h["title"] for h in R.due(old, self.HEADS, "d2")], ["L1", "L2"])     # a new paper: unmatched ones get another look
        self.assertEqual([h["title"] for h in R.due({}, self.HEADS, "d1")], ["L0", "L1", "L2"])

    def test_merge_keeps_two_days_and_stamps_only_real_work(self):
        old = {"reviewedAt": "old", "links": {"gone": {"card": "c1", "at": NOW - 3 * R.DAY_MS, "deck": "d"}, "L0": {"card": "", "at": NOW - 1000, "deck": "d"}}}
        new = R.merge(old, {"L0": "c1"}, "d2", NOW)
        self.assertEqual(new["links"], {"L0": {"card": "c1", "at": NOW, "deck": "d2"}})
        self.assertTrue(new["reviewedAt"].startswith("2026-12-02T22:00"))
        self.assertEqual(R.merge(old, {}, "d2", NOW)["reviewedAt"], "old")


if __name__ == "__main__":
    unittest.main()

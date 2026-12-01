"""Newspaper and publication date from a messy file name."""
import re
from datetime import date
from pathlib import Path

SUP = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹", "0123456789")
MONTHS = {m: i for i, m in enumerate("jan feb mar apr may jun jul aug sep oct nov dec".split(), 1)}
MONTH = r"((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)"
DAYNAME = r"(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day,?[\s_-]+)?"
month = lambda s: MONTHS[s[:3].lower()]
# the first pattern that gives a real date wins: (year, month, day) from its groups
PATTERNS = [(re.compile(p, re.I), f) for p, f in [
    (r"(?<!\d)(20\d{2})(\d{2})(\d{2})(?!\d)", lambda g, y: (g[0], g[1], g[2])),                                   # 20261127
    (r"(?<!\d)(\d{2})(\d{2})(20\d{2})(?!\d)", lambda g, y: (g[2], g[1], g[0])),                                   # 27112026
    (r"(?<!\d)(\d{1,2})[-./](\d{1,2})[-./](20\d{2})(?!\d)", lambda g, y: (g[2], g[1], g[0])),                     # 27-11-2026
    (DAYNAME + r"(?<!\d)(\d{1,2})(?:st|nd|rd|th)?[\s_.-]+" + MONTH + r"[\s_,.-]+(20\d{2})(?!\d)", lambda g, y: (g[2], month(g[1]), g[0])),   # 27 November 2026
    (DAYNAME + r"(?<![a-z])" + MONTH + r"[\s_.-]+(\d{1,2})(?:st|nd|rd|th)?[\s_,.-]+(20\d{2})(?!\d)", lambda g, y: (g[2], month(g[0]), g[1])),  # November 27, 2026
    (r"(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,?_+(\d{1,2})_(\d{1,2})_(\d{2})(?!\d)", lambda g, y: (2000 + int(g[2]), g[0], g[1])),           # Fri,_11_27_26
    (r"(?<!\d)(\d{2})(\d{2})(\d{2})(?!\d)", lambda g, y: (2000 + int(g[2]), g[1], g[0])),                         # 271126
    (r"(?<=[\s_-])(\d{2})(\d{2})(?!\d)", lambda g, y: (y, g[1], g[0])),                                           # NYT 2711, WSJ_2711
]]


def parse_meta(fn, today=None):
    """-> {"outlet", "pub_date"}; pub_date is None when the name carries no date."""
    stem = Path(fn).stem
    s, today = re.sub(r"\s*\(\d{1,2}\)$", "", stem.translate(SUP)), today or date.today()
    for pat, parts in PATTERNS:
        for m in pat.finditer(s):
            found = []
            # a day and month alone belong to the year that puts them nearest: 3112 read in January is last year's
            for y in (today.year, today.year - 1, today.year + 1) if len(m.groups()) == 2 else (today.year,):
                try:
                    found.append(date(*map(int, parts(m.groups(), y))))
                except ValueError:
                    pass
            if not found:
                continue
            d = min(found, key=lambda x: abs(x - today))
            outlet = re.sub(r"[\s_\-,.]+", " ", s[:m.start()] + " " + s[m.end():]).strip()
            return {"outlet": outlet or stem, "pub_date": d.isoformat()}
    return {"outlet": re.sub(r"[\s_\-,.]+", " ", s).strip() or stem, "pub_date": None}

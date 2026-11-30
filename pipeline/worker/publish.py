"""Runs on the host from a timer: outbox -> site checkout -> git push (Vercel redeploys). Keeps the file until the push worked."""
import fcntl
import json
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import edition as E


def merge(decks, day, rows, now):
    p = decks / f"{day}.json"
    old = json.loads(p.read_text(encoding="utf-8")) if p.exists() else None
    deck = old
    for outlet in dict.fromkeys(r["outlet"] for r in rows):
        deck = E.merge_deck(deck, [r["card"] for r in rows if r["outlet"] == outlet], outlet, day, now)
    if old and len(deck["cards"]) == len(old["cards"]):
        return 0
    E.save_deck(decks, deck)
    return len(deck["cards"]) - (len(old["cards"]) if old else 0)


def main(outbox, site):
    git = lambda *a: subprocess.run(["git", "-C", str(site), *a], check=True, capture_output=True, text=True, timeout=180).stdout
    files = [(p, p.read_bytes()) for p in sorted(outbox.glob("20??-??-??.json"))]
    if not files:
        return
    git("fetch", "-q", "origin", "main")
    git("reset", "-q", "--hard", "origin/main")
    now = datetime.now(timezone(timedelta(hours=9))).isoformat(timespec="seconds")
    added = sum(merge(site / "public" / "decks", p.stem, json.loads(b), now) for p, b in files)
    if added:
        git("add", "public/decks")
        git("-c", "user.name=NewsDeck bot", "-c", "user.email=newsdeck-bot@users.noreply.github.com", "commit", "-q", "-m", f"deck: {added} cards added")
        git("push", "-q", "origin", "HEAD:main")
    for p, b in files:
        if p.read_bytes() == b:        # a newer file written meanwhile stays for the next run
            p.unlink()
    print(f"published {added} cards")


if __name__ == "__main__":
    home = Path.home()
    with open(home / "News-Bot" / "publish.lock", "w") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            sys.exit(0)
        try:
            main(home / "News-Bot" / "work" / "outbox", home / "newsdeck-site")
        except subprocess.CalledProcessError as e:
            sys.exit(f"git failed: {e.stderr[-400:]}")

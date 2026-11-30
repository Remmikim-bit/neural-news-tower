# News worker

Scanned newspaper PDF (Telegram) → spool → OCR → Gemini chooses, then writes → Postgres → outbox → git push → site.

- `worker.py` queue, keys and models, one thread per key. `publish.py` outbox to site, run by a timer on the host.
- `ocr_cache.py`, `split_cols.py`, `articles.py` read the page and find the articles. No AI service.
- `edition.py` asks Gemini twice per paper and checks every number against the article.
- One card comes from one article. A card about an event another paper already covered carries `event`; the site stacks them.
- A busy model is skipped for the next one; when none answers the paper waits 5, 10, 20, then 30 minutes.

Tests: `test_two_step.py`, `test_edition.py` (plain Python), `test_worker.py` (needs a throwaway Postgres), `mutate.py` (breaks the code on purpose).

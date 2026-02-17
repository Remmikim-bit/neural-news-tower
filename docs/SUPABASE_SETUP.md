# Supabase Setup Guide

## 1. Project/API setup
1. Create a Supabase project.
2. Open `Project Settings > API`.
3. Copy:
   - `Project URL`
   - `anon public` key

## 2. DB schema + RLS
1. Open `SQL Editor` in Supabase.
2. Paste and run `supabase/schema.sql`.

This creates:
- `articles`
- `article_localizations`
- `timelines`
- `timeline_articles`
- `user_preferences`
- extensions: `vector`, `pgcrypto`
- public read-only RLS policies for frontend fetch (`articles`, `article_localizations`, `timelines`, `timeline_articles`)
- authenticated user-only RLS policies for personalization (`user_preferences`)

## 3. Frontend env
Create `.env.local` in project root:

```env
VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
```

## 4. Verify data fetch
1. Insert one row into `articles` from Supabase table editor.
2. Run app:

```bash
npm run dev
```

3. Check feed page.
- If `articles` has rows, app renders Supabase data.
- If empty/misconfigured, app falls back to `MOCK_NEWS`.

## Notes
- Current frontend reads via Supabase RPC (`/rest/v1/rpc/get_latest_articles_localized`) first, then falls back to `/rest/v1/articles` when needed (`src/lib/supabase.ts`).
- Current policy is read-open (`select`) for `anon/authenticated`.
- Keep write operations restricted to server/service role in production.

## 5. Optional mock seed data
If you want sample rows for local verification, run `supabase/mock_seed.sql` in SQL Editor after applying `supabase/schema.sql`.

Important: keep `supabase/mock_seed.sql` synchronized with `supabase/schema.sql`.
Whenever schema columns/constraints/functions change, update both files together.

-- Neural News Tower: Supabase bootstrap schema
-- Execute in Supabase SQL Editor.

create extension if not exists vector;
create extension if not exists pgcrypto;

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  title text not null,
  summary text,
  content_markdown text,
  category text not null default 'WORLD',
  source text not null,
  timestamp timestamptz not null default now(),
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  reading_time integer,
  bias numeric(5,2) not null default 50,
  tags text[] not null default '{}',
  related_countries text[] not null default '{}',
  entities text[] not null default '{}',
  image_url text,
  priority integer not null default 0,
  featured boolean not null default false,
  event_id text,
  source_url text,
  ai_summary text,
  embedding vector(1536),
  created_at timestamptz not null default now()
);

create index if not exists idx_articles_timestamp_desc on public.articles (timestamp desc);
create index if not exists idx_articles_category on public.articles (category);
create index if not exists idx_articles_tags on public.articles using gin (tags);
create index if not exists idx_articles_entities on public.articles using gin (entities);

create table if not exists public.timelines (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.timeline_articles (
  timeline_id uuid not null references public.timelines(id) on delete cascade,
  article_id uuid not null references public.articles(id) on delete cascade,
  position integer not null default 0,
  primary key (timeline_id, article_id)
);

alter table public.articles enable row level security;
alter table public.timelines enable row level security;
alter table public.timeline_articles enable row level security;

-- Public read policy (for frontend anon key)
drop policy if exists "articles_select_public" on public.articles;
create policy "articles_select_public"
  on public.articles
  for select
  to anon, authenticated
  using (true);

drop policy if exists "timelines_select_public" on public.timelines;
create policy "timelines_select_public"
  on public.timelines
  for select
  to anon, authenticated
  using (true);

drop policy if exists "timeline_articles_select_public" on public.timeline_articles;
create policy "timeline_articles_select_public"
  on public.timeline_articles
  for select
  to anon, authenticated
  using (true);

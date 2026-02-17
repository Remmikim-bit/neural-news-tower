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
  author text,
  editor text,
  source_trust_score numeric(5,2),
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
  source_external_id text,
  original_locale text not null default 'en' check (original_locale in ('ko', 'en')),
  ai_summary text,
  metadata jsonb not null default '{}'::jsonb,
  embedding vector(1536),
  created_at timestamptz not null default now()
);

create index if not exists idx_articles_timestamp_desc on public.articles (timestamp desc);
create index if not exists idx_articles_category on public.articles (category);
create index if not exists idx_articles_tags on public.articles using gin (tags);
create index if not exists idx_articles_entities on public.articles using gin (entities);
create index if not exists idx_articles_original_locale on public.articles (original_locale);
create index if not exists idx_articles_source_url on public.articles (source_url);
create unique index if not exists idx_articles_source_url_published_at_unique
  on public.articles (source_url, published_at)
  where source_url is not null and published_at is not null;
create unique index if not exists idx_articles_source_external_id_unique
  on public.articles (source, source_external_id)
  where source_external_id is not null;

-- Backward-safe migrations for already-provisioned projects
alter table public.articles add column if not exists source_external_id text;
alter table public.articles add column if not exists author text;
alter table public.articles add column if not exists editor text;
alter table public.articles add column if not exists source_trust_score numeric(5,2);
alter table public.articles add column if not exists original_locale text not null default 'en';
alter table public.articles add column if not exists metadata jsonb not null default '{}'::jsonb;
alter table public.articles
  drop constraint if exists articles_original_locale_check;
alter table public.articles
  add constraint articles_original_locale_check
  check (original_locale in ('ko', 'en'));

-- Localized content per article (ko/en)
create table if not exists public.article_localizations (
  article_id uuid not null references public.articles(id) on delete cascade,
  locale text not null check (locale in ('ko', 'en')),
  title text not null,
  summary text,
  content_markdown text,
  ai_summary text,
  ai_insight jsonb not null default '{}'::jsonb,
  contention_points jsonb not null default '[]'::jsonb,
  translated_from_locale text check (translated_from_locale in ('ko', 'en')),
  quality_score numeric(5,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (article_id, locale)
);

alter table public.article_localizations add column if not exists ai_insight jsonb not null default '{}'::jsonb;
alter table public.article_localizations add column if not exists contention_points jsonb not null default '[]'::jsonb;

create index if not exists idx_article_localizations_locale
  on public.article_localizations (locale);
create index if not exists idx_article_localizations_updated_at
  on public.article_localizations (updated_at desc);

-- Keep updated_at fresh
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_articles_set_updated_at on public.articles;
create trigger trg_articles_set_updated_at
before update on public.articles
for each row execute function public.set_updated_at();

drop trigger if exists trg_article_localizations_set_updated_at on public.article_localizations;
create trigger trg_article_localizations_set_updated_at
before update on public.article_localizations
for each row execute function public.set_updated_at();

drop trigger if exists trg_user_preferences_set_updated_at on public.user_preferences;
create trigger trg_user_preferences_set_updated_at
before update on public.user_preferences
for each row execute function public.set_updated_at();

-- Locale-aware read helper with fallback.
-- preferred locale row first, fallback locale second.
create or replace function public.get_latest_articles_localized(
  p_locale text default 'en',
  p_limit integer default 20,
  p_fallback_locale text default 'en'
)
returns table (
  id uuid,
  slug text,
  title text,
  summary text,
  content_markdown text,
  category text,
  source text,
  author text,
  editor text,
  source_trust_score numeric(5,2),
  "timestamp" timestamptz,
  published_at timestamptz,
  updated_at timestamptz,
  reading_time integer,
  bias numeric(5,2),
  tags text[],
  related_countries text[],
  entities text[],
  image_url text,
  priority integer,
  featured boolean,
  event_id text,
  source_url text,
  original_locale text,
  locale text
)
language sql
stable
as $$
  select
    a.id,
    a.slug,
    coalesce(lp.title, case when a.original_locale = p_locale then a.title end, lf.title, a.title) as title,
    coalesce(lp.summary, case when a.original_locale = p_locale then a.summary end, lf.summary, a.summary) as summary,
    coalesce(lp.content_markdown, case when a.original_locale = p_locale then a.content_markdown end, lf.content_markdown, a.content_markdown) as content_markdown,
    a.category,
    a.source,
    a.author,
    a.editor,
    a.source_trust_score,
    a.timestamp as "timestamp",
    a.published_at,
    a.updated_at,
    a.reading_time,
    a.bias,
    a.tags,
    a.related_countries,
    a.entities,
    a.image_url,
    a.priority,
    a.featured,
    a.event_id,
    a.source_url,
    a.original_locale,
    case
      when lp.locale is not null then lp.locale
      when a.original_locale = p_locale then p_locale
      when lf.locale is not null then lf.locale
      else a.original_locale
    end as locale
  from public.articles a
  left join lateral (
    select l.article_id, l.locale, l.title, l.summary, l.content_markdown
    from public.article_localizations l
    where l.article_id = a.id
      and l.locale = p_locale
    order by l.updated_at desc
    limit 1
  ) lp on true
  left join lateral (
    select l.article_id, l.locale, l.title, l.summary, l.content_markdown
    from public.article_localizations l
    where l.article_id = a.id
      and l.locale = p_fallback_locale
    order by l.updated_at desc
    limit 1
  ) lf on true
  order by a.timestamp desc nulls last
  limit greatest(p_limit, 1);
$$;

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

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferred_locale text not null default 'ko' check (preferred_locale in ('ko', 'en')),
  preferred_theme text not null default 'auto' check (preferred_theme in ('light', 'dark', 'auto')),
  interested_categories text[] not null default '{}',
  blocked_sources text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_preferences_updated_at
  on public.user_preferences (updated_at desc);

alter table public.user_preferences
  add column if not exists preferred_locale text not null default 'ko';
alter table public.user_preferences
  add column if not exists preferred_theme text not null default 'auto';
alter table public.user_preferences
  add column if not exists interested_categories text[] not null default '{}';
alter table public.user_preferences
  add column if not exists blocked_sources text[] not null default '{}';
alter table public.user_preferences
  drop constraint if exists user_preferences_preferred_locale_check;
alter table public.user_preferences
  add constraint user_preferences_preferred_locale_check
  check (preferred_locale in ('ko', 'en'));
alter table public.user_preferences
  drop constraint if exists user_preferences_preferred_theme_check;
alter table public.user_preferences
  add constraint user_preferences_preferred_theme_check
  check (preferred_theme in ('light', 'dark', 'auto'));

alter table public.articles enable row level security;
alter table public.article_localizations enable row level security;
alter table public.timelines enable row level security;
alter table public.timeline_articles enable row level security;
alter table public.user_preferences enable row level security;

-- Public read policy (for frontend anon key)
drop policy if exists "articles_select_public" on public.articles;
create policy "articles_select_public"
  on public.articles
  for select
  to anon, authenticated
  using (true);

drop policy if exists "article_localizations_select_public" on public.article_localizations;
create policy "article_localizations_select_public"
  on public.article_localizations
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

drop policy if exists "user_preferences_select_own" on public.user_preferences;
create policy "user_preferences_select_own"
  on public.user_preferences
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "user_preferences_insert_own" on public.user_preferences;
create policy "user_preferences_insert_own"
  on public.user_preferences
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "user_preferences_update_own" on public.user_preferences;
create policy "user_preferences_update_own"
  on public.user_preferences
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

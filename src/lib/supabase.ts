import type { NewsArticle } from '../types';
import type { SupportedLocale } from '../config/constants';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export interface SupabaseConfigStatus {
  ok: boolean;
  reason?: string;
}

interface SupabaseArticleRow {
  id: string;
  slug?: string | null;
  title: string;
  summary: string | null;
  content_markdown?: string | null;
  content?: string | null;
  category?: string | null;
  source?: string | null;
  author?: string | null;
  editor?: string | null;
  source_trust_score?: number | string | null;
  timestamp?: string | null;
  bias?: number | string | null;
  tags?: string[] | null;
  related_countries?: string[] | null;
  entities?: string[] | null;
  image_url?: string | null;
  priority?: number | null;
  event_id?: string | null;
  source_url?: string | null;
  ai_summary?: string | null;
  reading_time?: number | null;
  featured?: boolean | null;
  published_at?: string | null;
  created_at?: string;
  updated_at?: string;
  locale?: SupportedLocale | null;
}

export const isSupabaseConfigured = (): boolean => {
  return getSupabaseConfigStatus().ok;
};

export const getSupabaseConfigStatus = (): SupabaseConfigStatus => {
  if (!SUPABASE_URL) {
    return {
      ok: false,
      reason: 'VITE_SUPABASE_URL is missing. Check docs/SUPABASE_SETUP.md Step 3.',
    };
  }

  if (!SUPABASE_ANON_KEY) {
    return {
      ok: false,
      reason: 'VITE_SUPABASE_ANON_KEY is missing. Check docs/SUPABASE_SETUP.md Step 3.',
    };
  }

  if (!/^https:\/\/.+\.supabase\.co$/i.test(SUPABASE_URL)) {
    return {
      ok: false,
      reason: 'VITE_SUPABASE_URL format is invalid. Expected https://<project-ref>.supabase.co',
    };
  }

  return { ok: true };
};

const getHeaders = (): HeadersInit => {
  const status = getSupabaseConfigStatus();
  if (!status.ok) {
    throw new Error(status.reason);
  }

  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
};

const mapRowToArticle = (row: SupabaseArticleRow): NewsArticle => {
  const timestamp = row.timestamp || row.published_at || row.created_at || new Date().toISOString();
  const parsedBias =
    typeof row.bias === 'string' ? Number.parseFloat(row.bias) : row.bias;
  const parsedTrustScore =
    typeof row.source_trust_score === 'string' ? Number.parseFloat(row.source_trust_score) : row.source_trust_score;
  const bias = typeof parsedBias === 'number' && Number.isFinite(parsedBias) ? parsedBias : 50;
  const sourceTrustScore = typeof parsedTrustScore === 'number' && Number.isFinite(parsedTrustScore)
    ? parsedTrustScore
    : undefined;

  return {
    id: row.id,
    slug: row.slug ?? row.id,
    title: row.title,
    summary: row.summary ?? '',
    contentMarkdown: row.content_markdown ?? row.content ?? '',
    category: (row.category ?? 'WORLD') as NewsArticle['category'],
    source: row.source ?? 'Unknown Source',
    author: row.author ?? undefined,
    editor: row.editor ?? undefined,
    sourceTrustScore,
    bias,
    timestamp,
    tags: row.tags ?? [],
    relatedCountries: row.related_countries ?? [],
    entities: row.entities ?? [],
    imageUrl: row.image_url ?? undefined,
    priority: row.priority ?? 0,
    eventId: row.event_id ?? undefined,
    sourceUrl: row.source_url ?? undefined,
    aiSummary: row.ai_summary ?? undefined,
    readingTime: row.reading_time ?? undefined,
    featured: row.featured ?? false,
    publishedAt: row.published_at ?? undefined,
    updatedAt: row.updated_at ?? undefined,
    locale: row.locale ?? undefined,
  };
};

async function queryArticles(select: string[], order: string, limit: number, signal?: AbortSignal) {
  const query = new URLSearchParams({
    select: select.join(','),
    order,
    limit: String(limit),
  });

  const response = await fetch(`${SUPABASE_URL}/rest/v1/articles?${query.toString()}`, {
    method: 'GET',
    headers: getHeaders(),
    signal,
  });

  return response;
}

export async function fetchLatestArticles(
  limit = 20,
  signal?: AbortSignal,
  locale: SupportedLocale = 'en',
): Promise<NewsArticle[]> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured.');
  }

  const modernSelect = [
    'id',
    'slug',
    'title',
    'summary',
    'content_markdown',
    'category',
    'source',
    'author',
    'editor',
    'source_trust_score',
    'timestamp',
    'bias',
    'tags',
    'related_countries',
    'entities',
    'image_url',
    'priority',
    'event_id',
    'source_url',
    'ai_summary',
    'reading_time',
    'featured',
    'published_at',
    'created_at',
    'updated_at',
  ];

  const legacySelect = [
    'id',
    'title',
    'summary',
    'content',
    'source',
    'category',
    'tags',
    'image_url',
    'created_at',
  ];

  const minimalSelect = [
    'id',
    'title',
    'summary',
    'source',
    'category',
    'created_at',
  ];

  const localizedResponse = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_latest_articles_localized`, {
    method: 'POST',
    headers: getHeaders(),
    signal,
    body: JSON.stringify({
      p_locale: locale,
      p_limit: limit,
      p_fallback_locale: locale === 'ko' ? 'en' : 'ko',
    }),
  });

  if (localizedResponse.ok) {
    const localizedRows = (await localizedResponse.json()) as SupabaseArticleRow[];
    return localizedRows.map(mapRowToArticle);
  }

  let response = await queryArticles(modernSelect, 'timestamp.desc.nullslast', limit, signal);
  if (!response.ok) {
    response = await queryArticles(legacySelect, 'created_at.desc.nullslast', limit, signal);
  }
  if (!response.ok) {
    response = await queryArticles(minimalSelect, 'created_at.desc.nullslast', limit, signal);
  }

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Supabase query failed (${response.status}): ${detail}`);
  }

  const rows = (await response.json()) as SupabaseArticleRow[];
  return rows.map(mapRowToArticle);
}

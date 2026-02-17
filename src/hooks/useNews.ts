import { useEffect, useState } from 'react';
import type { NewsArticle } from '../types';
import { MOCK_NEWS } from '../data/mockNews';
import { fetchLatestArticles, getSupabaseConfigStatus } from '../lib/supabase';
import { ensureArticlePerspectives } from '../lib/perspectives';
import type { SupportedLocale } from '../config/constants';

type NewsSource = 'supabase' | 'mock';

interface SharedNewsState {
  articles: NewsArticle[];
  source: NewsSource;
  error: Error | null;
  hint: string | null;
}

const cachedNewsState = new Map<SupportedLocale, SharedNewsState>();
const inFlightLoad = new Map<SupportedLocale, Promise<SharedNewsState>>();

const loadNews = async (locale: SupportedLocale): Promise<SharedNewsState> => {
  const config = getSupabaseConfigStatus();
  if (!config.ok) {
    return {
      articles: MOCK_NEWS.map(ensureArticlePerspectives),
      source: 'mock',
      error: null,
      hint: config.reason ?? null,
    };
  }

  try {
    const latest = await fetchLatestArticles(20, undefined, locale);
    if (latest.length > 0) {
      return {
        articles: latest.map(ensureArticlePerspectives),
        source: 'supabase',
        error: null,
        hint: null,
      };
    }

    return {
      articles: MOCK_NEWS.map(ensureArticlePerspectives),
      source: 'mock',
      error: null,
      hint: 'Supabase articles table is empty. Insert data and refresh (docs/SUPABASE_SETUP.md Step 4).',
    };
  } catch (err) {
    const normalizedError = err instanceof Error ? err : new Error('Unknown error while loading news');
    return {
      articles: MOCK_NEWS.map(ensureArticlePerspectives),
      source: 'mock',
      error: normalizedError,
      hint: normalizedError.message,
    };
  }
};

export function useNews(locale: SupportedLocale) {
  const initial = cachedNewsState.get(locale);
  const [articles, setArticles] = useState<NewsArticle[]>(initial?.articles ?? []);
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<Error | null>(initial?.error ?? null);
  const [source, setSource] = useState<NewsSource>(initial?.source ?? 'mock');
  const [hint, setHint] = useState<string | null>(initial?.hint ?? null);

  useEffect(() => {
    let cancelled = false;

    const cached = cachedNewsState.get(locale);
    if (cached) {
      setArticles(cached.articles);
      setSource(cached.source);
      setError(cached.error);
      setHint(cached.hint);
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    setLoading(true);

    if (!inFlightLoad.has(locale)) {
      inFlightLoad.set(locale, loadNews(locale).then((result) => {
        cachedNewsState.set(locale, result);
        return result;
      }).finally(() => {
        inFlightLoad.delete(locale);
      }));
    }

    const request = inFlightLoad.get(locale);
    if (!request) {
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    request
      .then((result) => {
        if (cancelled) {
          return;
        }
        if (result.error) {
          console.error('Supabase error:', result.error);
        }
        setArticles(result.articles);
        setSource(result.source);
        setError(result.error);
        setHint(result.hint);
        setLoading(false);
      })
      .catch((unexpected) => {
        if (cancelled) {
          return;
        }
        const normalized = unexpected instanceof Error ? unexpected : new Error('Unexpected news loading error');
        console.error('Unexpected news error:', normalized);
        setArticles(MOCK_NEWS.map(ensureArticlePerspectives));
        setSource('mock');
        setError(normalized);
        setHint(normalized.message);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [locale]);

  return { articles, loading, error, source, hint };
}

export function clearNewsCache() {
  cachedNewsState.clear();
  inFlightLoad.clear();
}

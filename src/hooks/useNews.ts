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
  const [sessionStateByLocale, setSessionStateByLocale] = useState<Partial<Record<SupportedLocale, SharedNewsState>>>({});

  useEffect(() => {
    let cancelled = false;

    if (cachedNewsState.has(locale)) {
      return () => {
        cancelled = true;
      };
    }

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
        setSessionStateByLocale((previous) => ({ ...previous, [locale]: result }));
      })
      .catch((unexpected) => {
        if (cancelled) {
          return;
        }
        const normalized = unexpected instanceof Error ? unexpected : new Error('Unexpected news loading error');
        console.error('Unexpected news error:', normalized);
        setSessionStateByLocale((previous) => ({
          ...previous,
          [locale]: {
            articles: MOCK_NEWS.map(ensureArticlePerspectives),
            source: 'mock',
            error: normalized,
            hint: normalized.message,
          },
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [locale]);

  const resolved = cachedNewsState.get(locale) ?? sessionStateByLocale[locale];

  return {
    articles: resolved?.articles ?? [],
    loading: !resolved,
    error: resolved?.error ?? null,
    source: resolved?.source ?? 'mock',
    hint: resolved?.hint ?? null,
  };
}

export function clearNewsCache() {
  cachedNewsState.clear();
  inFlightLoad.clear();
}

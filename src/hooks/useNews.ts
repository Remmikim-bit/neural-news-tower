import { useEffect, useState } from 'react';
import type { NewsArticle } from '../types';
import { MOCK_NEWS } from '../data/mockNews';
import { fetchLatestArticles, isSupabaseConfigured } from '../lib/supabase';

export function useNews() {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const abortController = new AbortController();

    const load = async () => {
      try {
        if (!isSupabaseConfigured()) {
          setArticles(MOCK_NEWS);
          setLoading(false);
          return;
        }

        const latest = await fetchLatestArticles(20, abortController.signal);

        if (latest.length > 0) {
          setArticles(latest);
        } else {
          setArticles(MOCK_NEWS);
        }

        setLoading(false);
      } catch (err) {
        if (abortController.signal.aborted) {
          return;
        }

        const normalizedError = err instanceof Error ? err : new Error('Unknown error while loading news');
        console.error('Supabase error:', normalizedError);
        setError(normalizedError);
        setArticles(MOCK_NEWS);
        setLoading(false);
      }
    };

    load();

    return () => {
      abortController.abort();
    };
  }, []);

  return { articles, loading, error };
}

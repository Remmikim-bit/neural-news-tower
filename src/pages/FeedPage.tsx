import { useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { NewsFeed } from '../components/feed/NewsFeed';
import { useNews } from '../hooks/useNews';
import { useUIStore } from '../store/useUIStore';
import { SortOption, type NewsArticle } from '../types';
import { TREND_KEYWORDS } from '../data/mockNews';
import { rankArticlesByQuery } from '../lib/search';
import { hasEventById } from '../lib/events';

export const FeedPage = () => {
    const navigate = useNavigate();
    const { articles: liveArticles, source, hint } = useNews();
    const {
        activeCategory,
        searchQuery,
        sortBy,
        setSortBy,
        setSearchQuery,
        bookmarks,
        toggleBookmark,
    } = useUIStore();

    const [trendData, setTrendData] = useState(TREND_KEYWORDS);

    // Trending keywords auto-refresh
    useEffect(() => {
        const interval = setInterval(() => {
            setTrendData(prev => prev.map(item => {
                const change = Math.floor(Math.random() * 7) - 3;
                return {
                    ...item,
                    changeAmount: change,
                    change: change > 0 ? 'up' as const : change < 0 ? 'down' as const : 'same' as const
                };
            }));
        }, 15000);
        return () => clearInterval(interval);
    }, []);

    const filteredArticles = useMemo(() => {
        let filtered = liveArticles;

        if (activeCategory) {
            filtered = filtered.filter(article => article.category === activeCategory);
        }

        if (searchQuery.trim()) {
            filtered = rankArticlesByQuery(filtered, searchQuery).map((item) => item.article);
        }

        const sorted = [...filtered];
        switch (sortBy) {
            case SortOption.DATE:
                sorted.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
                break;
            case SortOption.POPULARITY:
                sorted.sort((a, b) => (b.stats?.views || 0) - (a.stats?.views || 0));
                break;
            case SortOption.IMPACT:
            default:
                sorted.sort((a, b) => (b.priority || 0) - (a.priority || 0));
                break;
        }

        return sorted;
    }, [liveArticles, activeCategory, searchQuery, sortBy]);

    const handleTrendClick = (keyword: string) => {
        setSearchQuery(keyword);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleSelectArticle = (article: NewsArticle) => {
        if (hasEventById(article.eventId)) {
            navigate(`/event/${article.eventId}`);
        } else {
            navigate(`/article/${article.id}`);
        }
    };

    const handleSelectEvent = (eventId: string) => {
        navigate(`/event/${eventId}`);
    };

    return (
        <>
            {source === 'mock' && hint && (
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
                    <div className="rounded-lg border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3 text-sm">
                        <span className="font-bold mr-2">Supabase fallback:</span>
                        {hint}
                    </div>
                </div>
            )}

            <NewsFeed
                articles={filteredArticles}
                trendData={trendData}
                onSelectArticle={handleSelectArticle}
                onTrendClick={handleTrendClick}
                sortBy={sortBy}
                onSortChange={setSortBy}
                onSelectEvent={handleSelectEvent}
                bookmarks={bookmarks}
                onToggleBookmark={toggleBookmark}
            />
        </>
    );
};

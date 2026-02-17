import React, { useMemo } from 'react';
import { ArrowDownNarrowWide as SortDesc } from '../../lib/icons';
import type { NewsArticle, TrendKeyword } from '../../types';
import { SortOption } from '../../types';
import { getText, type SupportedLocale } from '../../config/constants';
import { NewsFeedLayout } from './NewsFeedLayout';
import { LeftColumn } from './LeftColumn';
import { CenterColumn } from './CenterColumn';
import { RightColumn } from './RightColumn';

interface NewsFeedProps {
    articles: NewsArticle[];
    onSelectArticle: (article: NewsArticle) => void;
    topTimelineArticles: NewsArticle[];
    onOpenTimeline: (articleId: string) => void;
    onTrendClick: (keyword: string) => void;
    sortBy: SortOption;
    onSortChange: (sort: SortOption) => void;
    trendData: TrendKeyword[];
    bookmarks: Set<string>;
    onToggleBookmark: (id: string) => void;
    locale: SupportedLocale;
}

export const NewsFeed: React.FC<NewsFeedProps> = ({
    articles,
    onSelectArticle,
    topTimelineArticles,
    onOpenTimeline,
    sortBy,
    onSortChange,
    locale,
}) => {
    const TEXT = getText(locale);

    // --- Data Preparation ---
    const topBriefing = useMemo(() => topTimelineArticles.slice(0, 5), [topTimelineArticles]);
    
    // Hero is the #1 story, or the first from articles if timeline is empty
    const heroArticle = useMemo(() => topTimelineArticles[0] || articles[0], [topTimelineArticles, articles]);
    
    // Feed articles for the center column (excluding the hero)
    const centerFeedArticles = useMemo(() => {
        const heroId = heroArticle?.id;
        return articles.filter(a => a.id !== heroId).slice(0, 10);
    }, [articles, heroArticle]);

    // Blindspot articles (Mock logic: finding articles with bias > 60 or < 40)
    const blindspotArticles = useMemo(() => {
        return articles
            .filter(a => (a.bias > 60 || a.bias < 40) && a.id !== heroArticle?.id)
            .slice(0, 3);
    }, [articles, heroArticle]);

    const labels = locale === 'ko'
        ? {
            topTimeline: 'TOP 10 TIMELINE',
            hotNow: '지금 가장 뜨거운 사건',
        }
        : {
            topTimeline: 'TOP 10 TIMELINE',
            hotNow: 'Hottest event right now',
        };

    return (
        <div className="min-h-screen bg-white dark:bg-[#09090b]">
             {/* Feed Header */}
            <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-4">
                 <header className="flex items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
                    <div>
                        <p className="text-[10px] uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400 font-black">{labels.hotNow}</p>
                        <h2 className="text-3xl md:text-4xl font-black text-slate-900 dark:text-white tracking-tighter mt-1">{labels.topTimeline}</h2>
                    </div>
                    <div className="flex items-center gap-2">
                        <SortDesc size={16} className="text-gray-500" />
                        <select
                            value={sortBy}
                            onChange={(e) => onSortChange(e.target.value as SortOption)}
                            className="text-xs font-bold text-gray-700 dark:text-gray-300 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-sm"
                        >
                            <option value={SortOption.IMPACT}>{TEXT.sortByImpact}</option>
                            <option value={SortOption.DATE}>{TEXT.sortByDate}</option>
                            <option value={SortOption.POPULARITY}>{TEXT.sortByPopularity}</option>
                        </select>
                    </div>
                </header>
            </div>

            {/* Main 3-Column Layout */}
            <NewsFeedLayout
                leftColumn={
                    <LeftColumn 
                        articles={topBriefing} 
                        onSelectArticle={onSelectArticle}
                    />
                }
                centerColumn={
                    <CenterColumn 
                        heroArticle={heroArticle} 
                        feedArticles={centerFeedArticles} 
                        onOpenTimeline={onOpenTimeline}
                    />
                }
                rightColumn={
                    <RightColumn 
                        blindspotArticles={blindspotArticles} 
                        onSelectArticle={onSelectArticle}
                    />
                }
            />
        </div>
    );
};

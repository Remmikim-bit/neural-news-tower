import React, { useEffect, useMemo, useState } from 'react';
import { TrendingUp, ArrowDownNarrowWide as SortDesc, ChevronRight, ChevronLeft, Bookmark } from '../../lib/icons';
import type { NewsArticle, TrendKeyword } from '../../types';
import { SortOption } from '../../types';
import { getText, type SupportedLocale } from '../../config/constants';
import { AnimatePresence, motion } from 'framer-motion';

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

const fallbackImage = 'https://images.unsplash.com/photo-1495020689067-958852a7765e?q=80&w=1200&auto=format&fit=crop';

export const NewsFeed: React.FC<NewsFeedProps> = ({
    articles,
    onSelectArticle,
    topTimelineArticles,
    onOpenTimeline,
    onTrendClick,
    sortBy,
    onSortChange,
    trendData,
    bookmarks,
    onToggleBookmark,
    locale,
}) => {
    const TEXT = getText(locale);
    const [activeSlide, setActiveSlide] = useState(0);
    const [isAutoPlayPaused, setIsAutoPlayPaused] = useState(false);

    const topTen = useMemo(() => topTimelineArticles.slice(0, 10), [topTimelineArticles]);
    const dailyBriefing = useMemo(() => topTen.slice(0, 5), [topTen]);

    const otherMediaMostViewed = useMemo(() => {
        const used = new Set<string>();
        return [...articles]
            .filter((article) => {
                if (used.has(article.source)) {
                    return false;
                }
                used.add(article.source);
                return true;
            })
            .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
            .slice(0, 6);
    }, [articles]);

    const personalizedPicks = useMemo(() => [...articles].slice(0, 3), [articles]);
    const localNews = useMemo(() => [...articles].filter((article) => article.relatedCountries.includes('KR')).slice(0, 3), [articles]);
    const socialBuzz = useMemo(() => trendData.slice(0, 6), [trendData]);

    const myBiasStats = useMemo(() => {
        const consumed = articles.filter((article) => bookmarks.has(article.id));
        const base = consumed.length > 0 ? consumed : articles.slice(0, 12);
        if (base.length === 0) {
            return { progressive: 33, neutral: 34, conservative: 33 };
        }

        let progressive = 0;
        let neutral = 0;
        let conservative = 0;

        base.forEach((article) => {
            if (article.bias < 45) {
                progressive += 1;
                return;
            }
            if (article.bias > 55) {
                conservative += 1;
                return;
            }
            neutral += 1;
        });

        const total = Math.max(1, progressive + neutral + conservative);
        return {
            progressive: Math.round((progressive / total) * 100),
            neutral: Math.round((neutral / total) * 100),
            conservative: Math.round((conservative / total) * 100),
        };
    }, [articles, bookmarks]);

    const labels = locale === 'ko'
        ? {
            topTimeline: 'TOP 10 TIMELINE',
            dailyBriefing: 'DAILY BRIEFING',
            realtimeRanking: '실시간 랭킹',
            mostViewedOtherMedia: '가장 많이 본 타 언론사',
            subscribeTitle: '뉴스레터 구독',
            subscribeDesc: '핵심 이슈와 편향 분석 요약',
            myBias: '나의 언론 편향도',
            myInterest: '내 관심사 뉴스',
            myLocal: '내 지역 뉴스',
            socialNews: 'SNS 뉴스',
            hotNow: '지금 가장 뜨거운 사건',
            slideCta: '타임라인 보기',
            progressive: '진보',
            neutral: '중립',
            conservative: '보수',
        }
        : {
            topTimeline: 'TOP 10 TIMELINE',
            dailyBriefing: 'DAILY BRIEFING',
            realtimeRanking: 'Realtime Ranking',
            mostViewedOtherMedia: 'Most Viewed in Other Media',
            subscribeTitle: 'Subscribe',
            subscribeDesc: 'Daily digest of key events and bias analysis',
            myBias: 'My Media Bias',
            myInterest: 'My Interest News',
            myLocal: 'My Local News',
            socialNews: 'SNS News',
            hotNow: 'Hottest event right now',
            slideCta: 'Open timeline',
            progressive: 'Progressive',
            neutral: 'Neutral',
            conservative: 'Conservative',
        };

    const maxSlideIndex = Math.max(0, topTen.length - 1);
    const goPrev = () => setActiveSlide((prev) => (prev <= 0 ? maxSlideIndex : prev - 1));
    const goNext = () => setActiveSlide((prev) => (prev >= maxSlideIndex ? 0 : prev + 1));
    const normalizedSlideIndex = Math.min(activeSlide, maxSlideIndex);
    const activeArticle = topTen[normalizedSlideIndex];

    useEffect(() => {
        if (topTen.length <= 1 || isAutoPlayPaused) {
            return;
        }

        const timer = window.setInterval(() => {
            setActiveSlide((prev) => (prev >= topTen.length - 1 ? 0 : prev + 1));
        }, 5000);

        return () => {
            window.clearInterval(timer);
        };
    }, [topTen.length, isAutoPlayPaused]);

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <header className="border-y border-slate-300 dark:border-slate-700 py-4 mb-6">
                <div className="flex items-end justify-between gap-4">
                    <div>
                        <p className="text-[10px] uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400 font-black">{labels.hotNow}</p>
                        <h2 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight mt-1">{labels.topTimeline}</h2>
                    </div>
                    <div className="flex items-center gap-2">
                        <SortDesc size={16} className="text-gray-500" />
                        <select
                            value={sortBy}
                            onChange={(e) => onSortChange(e.target.value as SortOption)}
                            className="text-xs font-bold text-gray-700 dark:text-gray-300 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1"
                        >
                            <option value={SortOption.IMPACT}>{TEXT.sortByImpact}</option>
                            <option value={SortOption.DATE}>{TEXT.sortByDate}</option>
                            <option value={SortOption.POPULARITY}>{TEXT.sortByPopularity}</option>
                        </select>
                    </div>
                </div>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-12 border border-slate-300 dark:border-slate-700 divide-y lg:divide-y-0 lg:divide-x divide-slate-300 dark:divide-slate-700">
                <aside className="lg:col-span-3 p-5 order-2 lg:order-1">
                    <h3 className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400 mb-4">{labels.dailyBriefing}</h3>
                    <div className="space-y-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                        {dailyBriefing.map((article, idx) => (
                            <button key={article.id} onClick={() => onSelectArticle(article)} className="w-full text-left group">
                                <p className="text-[10px] font-black text-slate-400 mb-1">{String(idx + 1).padStart(2, '0')} · {article.source}</p>
                                <p className="text-[15px] leading-snug font-semibold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 line-clamp-2">
                                    {article.title}
                                </p>
                            </button>
                        ))}
                    </div>

                    <div className="pt-5">
                        <div className="flex items-center gap-2 mb-3">
                            <TrendingUp size={14} className="text-red-600" />
                            <h4 className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">{labels.realtimeRanking}</h4>
                        </div>
                        <ul className="space-y-2">
                            {trendData.slice(0, 6).map((item) => (
                                <li key={item.rank} onClick={() => onTrendClick(item.text)} className="cursor-pointer flex gap-2 text-sm hover:text-blue-700 dark:hover:text-blue-400">
                                    <span className="font-black text-slate-400 w-5">{item.rank}</span>
                                    <span className="line-clamp-1 text-slate-700 dark:text-slate-300">{item.text}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </aside>

                <section className="lg:col-span-6 p-5 order-1 lg:order-2" onMouseEnter={() => setIsAutoPlayPaused(true)} onMouseLeave={() => setIsAutoPlayPaused(false)}>
                    {activeArticle ? (
                        <>
                            <AnimatePresence mode="wait">
                                <motion.button
                                    key={activeArticle.id}
                                    type="button"
                                    onClick={() => onOpenTimeline(activeArticle.id)}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    transition={{ duration: 0.28, ease: 'easeOut' }}
                                    className="w-full text-left"
                                >
                                    <img src={activeArticle.imageUrl || fallbackImage} alt={activeArticle.title} className="w-full h-72 md:h-[22rem] object-cover mb-4" />
                                    <p className="text-[10px] uppercase tracking-[0.2em] font-black text-slate-500 dark:text-slate-400 mb-2">
                                        #{String(normalizedSlideIndex + 1).padStart(2, '0')} · {activeArticle.source}
                                    </p>
                                    <h3 className="text-2xl md:text-[2rem] leading-tight font-black text-slate-900 dark:text-white mb-3">
                                        {activeArticle.title}
                                    </h3>
                                    <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-3 mb-3">{activeArticle.summary}</p>
                                </motion.button>
                            </AnimatePresence>

                            <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 pt-3">
                                <button onClick={goPrev} className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-widest text-slate-500 hover:text-blue-700 dark:hover:text-blue-400">
                                    <ChevronLeft size={14} /> Prev
                                </button>
                                <div className="flex items-center gap-3">
                                    <button onClick={() => onOpenTimeline(activeArticle.id)} className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-widest text-blue-700 dark:text-blue-400">
                                        {labels.slideCta} <ChevronRight size={14} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onToggleBookmark(activeArticle.id)}
                                        className={`p-1.5 border ${bookmarks.has(activeArticle.id)
                                            ? 'border-blue-600 text-blue-600 dark:text-blue-300'
                                            : 'border-slate-300 dark:border-slate-700 text-slate-500'
                                            }`}
                                        aria-label={bookmarks.has(activeArticle.id) ? TEXT.bookmarked : TEXT.bookmark}
                                    >
                                        <Bookmark size={13} />
                                    </button>
                                    <button onClick={goNext} className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-widest text-slate-500 hover:text-blue-700 dark:hover:text-blue-400">
                                        Next <ChevronRight size={14} />
                                    </button>
                                </div>
                            </div>
                        </>
                    ) : (
                        <p className="text-sm text-slate-500">No timeline data available.</p>
                    )}

                    <div className="mt-4 border-t border-slate-200 dark:border-slate-800 pt-3 overflow-x-auto">
                        <div className="flex gap-2 min-w-max">
                            {topTen.map((article, idx) => (
                                <button
                                    key={article.id}
                                    onClick={() => setActiveSlide(idx)}
                                    className={`relative w-16 h-11 border ${normalizedSlideIndex === idx ? 'border-blue-600' : 'border-slate-300 dark:border-slate-700 opacity-75'}`}
                                >
                                    <img src={article.imageUrl || fallbackImage} alt={article.title} className="w-full h-full object-cover" />
                                    <span className="absolute inset-x-0 bottom-0 text-[9px] font-black text-white bg-black/45">{idx + 1}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="mt-5 border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
                        {topTen.map((article, idx) => (
                            <button key={`${article.id}-line`} onClick={() => onOpenTimeline(article.id)} className="w-full text-left group flex items-start gap-3">
                                <span className="text-xs font-black text-slate-400 mt-0.5">{String(idx + 1).padStart(2, '0')}</span>
                                <span className="text-sm font-medium text-slate-800 dark:text-slate-200 group-hover:text-blue-700 dark:group-hover:text-blue-400 line-clamp-1">{article.title}</span>
                            </button>
                        ))}
                    </div>
                </section>

                <aside className="lg:col-span-3 p-5 order-3">
                    <h3 className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400 mb-4">{labels.mostViewedOtherMedia}</h3>
                    <div className="space-y-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                        {otherMediaMostViewed.map((article) => (
                            <button key={article.id} onClick={() => onSelectArticle(article)} className="w-full text-left group">
                                <p className="text-[10px] font-black text-slate-400 mb-1">{article.source}</p>
                                <p className="text-[15px] leading-snug font-semibold text-slate-900 dark:text-white line-clamp-2 group-hover:text-blue-700 dark:group-hover:text-blue-400">
                                    {article.title}
                                </p>
                            </button>
                        ))}
                    </div>

                    <div className="pt-5">
                        <h4 className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 mb-2">{labels.subscribeTitle}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">{labels.subscribeDesc}</p>
                        <input type="email" placeholder={TEXT.subscribeEmail} className="w-full text-sm px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                        <button className="w-full mt-2 px-3 py-2 text-xs font-black uppercase tracking-widest bg-slate-900 dark:bg-white text-white dark:text-slate-900">
                            {TEXT.joinNow}
                        </button>
                    </div>
                </aside>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 border-x border-b border-slate-300 dark:border-slate-700 divide-y md:divide-y-0 md:divide-x divide-slate-300 dark:divide-slate-700">
                <section className="p-4">
                    <h4 className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 mb-2">{labels.myBias}</h4>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                        {labels.progressive} {myBiasStats.progressive}% · {labels.neutral} {myBiasStats.neutral}% · {labels.conservative} {myBiasStats.conservative}%
                    </p>
                </section>
                <section className="p-4">
                    <h4 className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 mb-2">{labels.myInterest}</h4>
                    <div className="space-y-1.5">
                        {personalizedPicks.map((article) => (
                            <button key={article.id} onClick={() => onSelectArticle(article)} className="w-full text-left text-sm text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 line-clamp-1">
                                {article.title}
                            </button>
                        ))}
                    </div>
                </section>
                <section className="p-4">
                    <h4 className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 mb-2">{labels.myLocal}</h4>
                    <div className="space-y-1.5">
                        {localNews.length === 0 && <p className="text-sm text-slate-500">지역 뉴스 데이터를 수집 중입니다.</p>}
                        {localNews.map((article) => (
                            <button key={article.id} onClick={() => onSelectArticle(article)} className="w-full text-left text-sm text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 line-clamp-1">
                                {article.title}
                            </button>
                        ))}
                    </div>
                </section>
                <section className="p-4">
                    <h4 className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 mb-2">{labels.socialNews}</h4>
                    <div className="space-y-1.5">
                        {socialBuzz.map((item) => (
                            <button key={item.rank} onClick={() => onTrendClick(item.text)} className="w-full text-left text-sm text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 line-clamp-1">
                                #{item.rank} {item.text}
                            </button>
                        ))}
                    </div>
                </section>
            </div>
        </div>
    );
};

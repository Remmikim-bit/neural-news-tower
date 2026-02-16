import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNews } from '../hooks/useNews';
import { useUIStore } from '../store/useUIStore';
import { mockEvents } from '../data/mockEvents';
import { hasEventById } from '../lib/events';

interface EventPhaseBookmark {
    id: string;
    eventId: string;
    eventTitle: string;
    phaseId: string;
    phaseTitle: string;
    date: string;
}

const parseEventBookmark = (value: string): { eventId: string; phaseId: string } | null => {
    if (!value.startsWith('event:')) {
        return null;
    }

    const [, eventId, phaseId] = value.split(':');
    if (!eventId || !phaseId) {
        return null;
    }

    return { eventId, phaseId };
};

export const BookmarksPage = () => {
    const navigate = useNavigate();
    const { articles } = useNews();
    const { bookmarks, toggleBookmark } = useUIStore();

    const bookmarkedArticleList = useMemo(
        () => articles.filter((article) => bookmarks.has(article.id)),
        [articles, bookmarks],
    );

    const bookmarkedPhases = useMemo<EventPhaseBookmark[]>(() => {
        const list: EventPhaseBookmark[] = [];

        bookmarks.forEach((bookmarkId) => {
            const parsed = parseEventBookmark(bookmarkId);
            if (!parsed) {
                return;
            }

            const event = mockEvents.find((item) => item.id === parsed.eventId);
            const phase = event?.phases.find((item) => item.id === parsed.phaseId);
            if (!event || !phase) {
                return;
            }

            list.push({
                id: bookmarkId,
                eventId: event.id,
                eventTitle: event.title,
                phaseId: phase.id,
                phaseTitle: phase.title,
                date: phase.date,
            });
        });

        return list.sort((a, b) => (a.date < b.date ? 1 : -1));
    }, [bookmarks]);

    return (
        <div className="min-h-screen bg-white dark:bg-[#09090b] text-slate-900 dark:text-slate-100">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                <div className="flex items-center justify-between mb-10">
                    <div>
                        <p className="text-[11px] uppercase tracking-[0.25em] text-slate-500">Library</p>
                        <h1 className="text-3xl md:text-4xl font-black mt-2">북마크 목록</h1>
                    </div>
                    <button
                        onClick={() => navigate('/')}
                        className="px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-sm font-bold"
                    >
                        피드로 돌아가기
                    </button>
                </div>

                <section className="mb-12">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-xl font-bold">기사 북마크</h2>
                        <span className="text-sm text-slate-500">{bookmarkedArticleList.length}건</span>
                    </div>
                    {bookmarkedArticleList.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-sm text-slate-500">
                            저장된 기사 북마크가 없습니다.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {bookmarkedArticleList.map((article) => (
                                <article
                                    key={article.id}
                                    className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60"
                                >
                                    <p className="text-[11px] uppercase text-blue-600 font-bold mb-2">{article.category}</p>
                                    <h3 className="font-bold text-lg leading-snug mb-3">{article.title}</h3>
                                    <p className="text-sm text-slate-500 mb-4 line-clamp-2">{article.summary}</p>
                                    <div className="flex items-center justify-between">
                                        <button
                                            onClick={() => toggleBookmark(article.id)}
                                            className="text-sm px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700"
                                        >
                                            북마크 해제
                                        </button>
                                        <button
                                            onClick={() => {
                                                if (hasEventById(article.eventId)) {
                                                    navigate(`/event/${article.eventId}`);
                                                    return;
                                                }
                                                navigate(`/article/${article.id}`);
                                            }}
                                            className="text-sm px-3 py-1.5 rounded-md bg-blue-600 text-white"
                                        >
                                            상세 보기
                                        </button>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>

                <section>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-xl font-bold">이벤트 단계 북마크</h2>
                        <span className="text-sm text-slate-500">{bookmarkedPhases.length}건</span>
                    </div>
                    {bookmarkedPhases.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-sm text-slate-500">
                            저장된 이벤트 단계 북마크가 없습니다.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {bookmarkedPhases.map((phase) => (
                                <div
                                    key={phase.id}
                                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-center justify-between gap-3"
                                >
                                    <div>
                                        <p className="text-xs text-slate-500 mb-1">{phase.date}</p>
                                        <h3 className="font-bold">{phase.phaseTitle}</h3>
                                        <p className="text-sm text-slate-500">{phase.eventTitle}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => toggleBookmark(phase.id)}
                                            className="text-sm px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700"
                                        >
                                            북마크 해제
                                        </button>
                                        <button
                                            onClick={() => navigate(`/event/${phase.eventId}`)}
                                            className="text-sm px-3 py-1.5 rounded-md bg-blue-600 text-white"
                                        >
                                            이벤트 보기
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
};

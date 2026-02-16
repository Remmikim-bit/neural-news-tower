import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Bookmark, ChevronLeft, Share2 } from '../lib/icons';
import { MarkdownViewer } from '../components/common/Visuals';
import { useNews } from '../hooks/useNews';
import { useUIStore } from '../store/useUIStore';
import { hasEventById } from '../lib/events';

export const ArticlePage = () => {
    const navigate = useNavigate();
    const { articleId } = useParams<{ articleId: string }>();
    const { articles, loading } = useNews();
    const { toggleBookmark, isBookmarked } = useUIStore();

    const article = useMemo(
        () => articles.find((item) => item.id === articleId),
        [articles, articleId],
    );

    if (loading) {
        return <div className="min-h-[50vh] flex items-center justify-center text-slate-500">Loading article...</div>;
    }

    if (!articleId || !article) {
        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
                <h1 className="text-2xl font-black mb-3">기사 정보를 찾을 수 없습니다.</h1>
                <button
                    onClick={() => navigate('/')}
                    className="px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-sm font-bold"
                >
                    피드로 이동
                </button>
            </div>
        );
    }

    const bookmarked = isBookmarked(article.id);

    const handleShare = async () => {
        const shareUrl = `${window.location.origin}/article/${article.id}`;
        try {
            if (navigator.share) {
                await navigator.share({
                    title: article.title,
                    text: article.summary,
                    url: shareUrl,
                });
                return;
            }
            await navigator.clipboard.writeText(shareUrl);
            window.alert('링크가 클립보드에 복사되었습니다.');
        } catch (error) {
            console.error('Share failed:', error);
        }
    };

    return (
        <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <button
                onClick={() => navigate('/')}
                className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white mb-6"
            >
                <ChevronLeft size={16} /> 피드로 돌아가기
            </button>

            <header className="mb-8">
                <p className="text-[11px] uppercase tracking-[0.2em] text-blue-600 font-bold mb-3">{article.category}</p>
                <h1 className="text-3xl md:text-4xl font-black leading-tight mb-4">{article.title}</h1>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed mb-5">{article.summary}</p>

                <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="text-sm text-slate-500">
                        {article.source} · {article.timestamp}
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={handleShare}
                            className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-blue-600 transition-colors"
                            aria-label="Share article"
                        >
                            <Share2 size={18} />
                        </button>
                        <button
                            onClick={() => toggleBookmark(article.id)}
                            className={`p-2 rounded-full transition-colors ${bookmarked
                                ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-blue-600'
                                }`}
                            aria-label={bookmarked ? 'Bookmarked article' : 'Bookmark article'}
                        >
                            <Bookmark size={18} />
                        </button>
                    </div>
                </div>
            </header>

            {article.imageUrl && (
                <div className="mb-8 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                    <img src={article.imageUrl} alt={article.title} className="w-full h-auto object-cover" />
                </div>
            )}

            <div className="prose prose-slate dark:prose-invert max-w-none">
                <MarkdownViewer content={article.contentMarkdown} />
            </div>

            {hasEventById(article.eventId) && (
                <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800">
                    <button
                        onClick={() => navigate(`/event/${article.eventId}`)}
                        className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold"
                    >
                        관련 이벤트 타임라인 보기
                    </button>
                </div>
            )}
        </article>
    );
};

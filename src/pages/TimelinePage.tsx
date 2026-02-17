import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Clock, MessageSquare } from '../lib/icons';
import { useNews } from '../hooks/useNews';
import { useUIStore } from '../store/useUIStore';
import { MarkdownViewer } from '../components/common/Visuals';
import { PersonGraph } from '../components/viz/PersonGraph';

interface TimelinePhase {
    id: string;
    title: string;
    date: string;
    contentMarkdown: string;
}

const extractTimelinePhases = (contentMarkdown: string, baseDate: string): TimelinePhase[] => {
    const rawSections = contentMarkdown
        .split('\n### ')
        .map((section, index) => (index === 0 ? section.replace(/^###\s*/, '') : section))
        .map((section) => section.trim())
        .filter(Boolean);

    const fallbackSection = contentMarkdown.trim() || '내용이 제공되지 않았습니다.';
    const sections = (rawSections.length > 0 ? rawSections : [fallbackSection]).slice(0, 10);

    return sections.map((section, index) => {
        const [headline, ...bodyLines] = section.split('\n');
        const title = headline?.trim() || `Phase ${index + 1}`;
        const body = bodyLines.join('\n').trim();
        return {
            id: `phase-${index + 1}`,
            title,
            date: baseDate,
            contentMarkdown: body ? `### ${title}\n${body}` : `### ${title}`,
        };
    });
};

export const TimelinePage = () => {
    const { articleId } = useParams<{ articleId: string }>();
    const navigate = useNavigate();
    const locale = useUIStore((state) => state.locale);
    const { articles, loading } = useNews(locale);
    const [selectedPhaseId, setSelectedPhaseId] = useState<string>('phase-1');

    const article = useMemo(
        () => articles.find((item) => item.id === articleId),
        [articles, articleId],
    );

    const phases = useMemo(() => {
        if (!article) {
            return [];
        }
        return extractTimelinePhases(article.contentMarkdown, article.timestamp);
    }, [article]);

    const activePhase = phases.find((phase) => phase.id === selectedPhaseId) || phases[0];

    const relatedArticles = useMemo(() => {
        if (!article) {
            return [];
        }
        const tagSet = new Set(article.tags);
        return articles
            .filter((item) => item.category === article.category || item.tags.some((tag) => tagSet.has(tag)))
            .slice(0, 20);
    }, [articles, article]);

    if (loading) {
        return <div className="min-h-[50vh] flex items-center justify-center text-slate-500">Loading timeline...</div>;
    }

    if (!article || phases.length === 0 || !activePhase) {
        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
                <h1 className="text-2xl font-black mb-3">타임라인을 구성할 수 없습니다.</h1>
                <button
                    onClick={() => navigate('/')}
                    className="px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-sm font-bold"
                >
                    피드로 이동
                </button>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#0f1115] pb-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <button
                    onClick={() => navigate('/')}
                    className="inline-flex items-center gap-2 text-sm font-bold text-white/70 hover:text-white mb-6"
                >
                    <ChevronLeft size={16} /> 피드로 돌아가기
                </button>

                <header className="mb-8">
                    <p className="text-[11px] uppercase tracking-[0.2em] text-cyan-400 font-bold mb-2">Top 10 Timeline</p>
                    <h1 className="text-3xl md:text-4xl font-black text-white leading-tight">{article.title}</h1>
                    <p className="text-slate-400 mt-3 max-w-3xl">{article.summary}</p>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <aside className="lg:col-span-3">
                        <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                            <h2 className="text-xs text-slate-400 uppercase tracking-widest mb-4">Timeline Phases</h2>
                            <div className="space-y-2">
                                {phases.map((phase) => (
                                    <button
                                        key={phase.id}
                                        onClick={() => setSelectedPhaseId(phase.id)}
                                        className={`w-full text-left p-3 rounded-lg border transition-colors ${activePhase.id === phase.id
                                            ? 'bg-cyan-500/15 border-cyan-400/40 text-white'
                                            : 'bg-white/0 border-white/10 text-slate-300 hover:bg-white/5'
                                            }`}
                                    >
                                        <p className="text-[11px] text-slate-400 mb-1">{phase.date}</p>
                                        <p className="font-bold text-sm leading-snug">{phase.title}</p>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </aside>

                    <section className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2 text-sm text-slate-500 mb-4">
                            <Clock size={16} /> {activePhase.date}
                        </div>
                        <div className="prose prose-slate dark:prose-invert max-w-none">
                            <MarkdownViewer content={activePhase.contentMarkdown} />
                        </div>

                        <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800">
                            <h3 className="font-black text-sm uppercase tracking-wider mb-4 flex items-center gap-2">
                                <MessageSquare size={16} /> 언론사별 시각 분석
                            </h3>
                            <div className="grid grid-cols-1 gap-3">
                                {(article.perspectives ?? []).map((perspective) => (
                                    <div
                                        key={`${perspective.sourceId}-${perspective.opinion}`}
                                        className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50"
                                    >
                                        <div className="flex items-center justify-between mb-1">
                                            <p className="font-bold text-sm">{perspective.source}</p>
                                            <span className="text-xs text-slate-500">Bias {perspective.bias}</span>
                                        </div>
                                        <p className="text-sm text-slate-600 dark:text-slate-300">{perspective.summary}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    <aside className="lg:col-span-3 space-y-4">
                        <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                            <h3 className="text-xs text-slate-300 uppercase tracking-widest mb-3">인물 관계도</h3>
                            <div className="h-[320px] rounded-lg overflow-hidden border border-white/10">
                                <PersonGraph articles={relatedArticles} />
                            </div>
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
};

import React, { useMemo, useState } from 'react';
import { ChevronLeft, Clock, Share2, Bookmark, CheckCircle2, ChevronRight, MessageSquare } from '../lib/icons';
import type { EventPhase } from '../types';
import { mockEvents } from '../data/mockEvents';
import { MarkdownViewer } from './common/Visuals';
import { BiasAnalyzerPanel } from './event/BiasAnalyzerPanel';
import { useUIStore } from '../store/useUIStore';

interface EventDetailProps {
    eventId: string;
    onBack: () => void;
}

const EventDetail: React.FC<EventDetailProps> = ({ eventId, onBack }) => {
    const event = useMemo(() => mockEvents.find((item) => item.id === eventId), [eventId]);
    const [selectedPhase, setSelectedPhase] = useState<string>(() => event?.phases[0]?.id ?? '');
    const { toggleBookmark, isBookmarked } = useUIStore();

    if (!event) {
        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
                <h1 className="text-2xl font-black mb-3">이벤트 정보를 찾을 수 없습니다.</h1>
                <button
                    onClick={onBack}
                    className="px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-sm font-bold"
                >
                    피드로 돌아가기
                </button>
            </div>
        );
    }

    const activePhase = event.phases.find((p: EventPhase) => p.id === selectedPhase) || event.phases[0];
    if (!activePhase) {
        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
                <h1 className="text-2xl font-black mb-3">이벤트 단계 정보를 찾을 수 없습니다.</h1>
                <button
                    onClick={onBack}
                    className="px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-sm font-bold"
                >
                    피드로 돌아가기
                </button>
            </div>
        );
    }

    const bookmarkId = `event:${event.id}:${activePhase.id}`;
    const bookmarked = isBookmarked(bookmarkId);

    const handleShare = async () => {
        const shareUrl = `${window.location.origin}/event/${event.id}`;
        const sharePayload = {
            title: `${event.title} - ${activePhase.title}`,
            text: activePhase.description,
            url: shareUrl,
        };

        try {
            if (navigator.share) {
                await navigator.share(sharePayload);
                return;
            }

            await navigator.clipboard.writeText(shareUrl);
            window.alert('링크가 클립보드에 복사되었습니다.');
        } catch (error) {
            console.error('Share failed:', error);
        }
    };

    return (
        <div className="min-h-screen bg-white dark:bg-[#09090b] pb-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
                <button
                    onClick={onBack}
                    className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 mb-6"
                >
                    <ChevronLeft size={18} /> 사건 목록으로
                </button>

                <header className="border-y border-slate-300 dark:border-slate-700 py-4 mb-8">
                    <div className="flex items-center gap-3 mb-3">
                        <span className="border border-blue-600 text-blue-700 dark:text-blue-300 text-[10px] font-black px-2 py-1 uppercase tracking-widest">
                            {event.status}
                        </span>
                        <span className="text-slate-500 text-xs font-mono">
                            시작일: {event.startDate}
                        </span>
                    </div>
                    <h1 className="text-4xl md:text-5xl font-black text-slate-900 dark:text-white mb-3 font-serif leading-tight">
                        {event.title}
                    </h1>
                    <p className="text-slate-600 dark:text-slate-400 text-lg max-w-4xl font-serif italic">
                        {event.summary}
                    </p>
                </header>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 border border-slate-300 dark:border-slate-700 divide-y lg:divide-y-0 lg:divide-x divide-slate-300 dark:divide-slate-700">
                {/* Left Sidebar: Timeline */}
                <div className="lg:col-span-3 p-4">
                    <div className="sticky top-24">
                        <h3 className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] mb-6 border-b border-slate-200 dark:border-slate-800 pb-2">
                            Timeline Updates
                        </h3>
                        <div className="space-y-0 relative">
                            <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-slate-200 dark:bg-slate-800"></div>

                            {event.phases.map((phase: EventPhase) => (
                                <div
                                    key={phase.id}
                                    onClick={() => setSelectedPhase(phase.id)}
                                    className={`relative pl-8 pb-8 cursor-pointer group`}
                                >
                                    <div className={`absolute left-0 top-1.5 w-[24px] h-[24px] rounded-full border-4 bg-white dark:bg-slate-900 z-10 transition-all ${selectedPhase === phase.id
                                        ? 'border-blue-600 scale-110 shadow-lg shadow-blue-500/20'
                                        : 'border-slate-200 dark:border-slate-800 group-hover:border-slate-400'
                                        }`}></div>

                                    <div className={`transition-all ${selectedPhase === phase.id ? 'translate-x-1' : ''}`}>
                                        <span className="text-[10px] font-mono text-slate-500 mb-1 block">
                                            {phase.date}
                                        </span>
                                        <h4 className={`text-sm font-bold leading-tight ${selectedPhase === phase.id ? 'text-blue-600 dark:text-blue-400' : 'text-slate-600 dark:text-gray-400'
                                            }`}>
                                            {phase.title}
                                        </h4>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Main Content Area: Detailed View */}
                <div className="lg:col-span-6 p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden animate-in slide-in-from-right-4 duration-500">
                        <div className="p-8 md:p-12">
                            <div className="flex justify-between items-start mb-8">
                                <div>
                                    <h2 className="text-3xl font-black text-slate-900 dark:text-white mb-2 font-serif">
                                        {activePhase.title}
                                    </h2>
                                    <div className="flex items-center gap-4 text-sm text-slate-500">
                                        <span className="flex items-center gap-1.5 font-bold">
                                            <Clock size={16} /> {activePhase.date}
                                        </span>
                                        <span className="flex items-center gap-1.5">
                                            <CheckCircle2 size={16} className="text-green-500" /> AI Verified
                                        </span>
                                    </div>
                                </div>

                                <div className="flex gap-2">
                                    <button
                                        onClick={handleShare}
                                        className="p-2 bg-slate-100 dark:bg-slate-800 rounded-full text-slate-500 hover:text-blue-600 transition-colors"
                                        aria-label="Share event"
                                    >
                                        <Share2 size={18} />
                                    </button>
                                    <button
                                        onClick={() => toggleBookmark(bookmarkId)}
                                        className={`p-2 rounded-full transition-colors ${bookmarked
                                            ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-blue-600'
                                            }`}
                                        aria-label={bookmarked ? 'Bookmarked event phase' : 'Bookmark event phase'}
                                    >
                                        <Bookmark size={18} />
                                    </button>
                                </div>
                            </div>

                            <div className="prose prose-slate dark:prose-invert max-w-none">
                                <MarkdownViewer content={activePhase.contentMarkdown} />
                            </div>

                            <div className="mt-12 pt-8 border-t border-slate-100 dark:border-slate-800">
                                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">
                                    관련 증빙 기사 ({activePhase.relatedArticles.length})
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {activePhase.relatedArticles.map((artId: string) => (
                                        <div
                                            key={artId}
                                            className="group p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
                                        >
                                            <span className="text-[9px] text-blue-600 font-bold uppercase mb-1 block">Article ID: {artId}</span>
                                            <h5 className="font-bold text-slate-800 dark:text-gray-200 text-sm group-hover:text-blue-600 leading-snug">
                                                해당 단계의 근거자료로 활용된 기사입니다.
                                            </h5>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Sidebar: Entities & Metadata */}
                <div className="lg:col-span-3 p-4 space-y-8">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
                        <h3 className="font-black text-sm text-slate-900 dark:text-white uppercase mb-4 tracking-wider">
                            관련 인물 및 조직
                        </h3>
                        <div className="space-y-3">
                            {event.relatedEntities.map((ent: string) => (
                                <div
                                    key={ent}
                                    className="flex items-center justify-between p-2 hover:bg-slate-50 dark:hover:bg-white/5 rounded-lg border border-transparent hover:border-slate-100 transition-all cursor-pointer group"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-500">
                                            {ent[0]}
                                        </div>
                                        <span className="text-sm font-bold text-slate-700 dark:text-gray-300 group-hover:text-blue-600">
                                            {ent}
                                        </span>
                                    </div>
                                    <ChevronRight size={14} className="text-slate-300" />
                                </div>
                            ))}
                        </div>
                    </div>

                    <BiasAnalyzerPanel
                        perspectives={activePhase.perspectives ?? []}
                        articleTitle={`${event.title} - ${activePhase.title}`}
                        articleSummary={activePhase.description}
                        articleContent={activePhase.contentMarkdown}
                        fallbackScore={activePhase.biasStatistics?.averageScore}
                    />

                    {activePhase.perspectives && activePhase.perspectives.length > 0 && (
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
                            <h3 className="font-black text-sm text-slate-900 dark:text-white uppercase mb-2 tracking-wider flex items-center gap-2">
                                <MessageSquare size={16} /> 언론사별 관점
                            </h3>
                            {activePhase.perspectives.map((p, idx) => (
                                <div key={idx} className="bg-slate-50 dark:bg-white/5 p-3 rounded-lg border border-slate-100 dark:border-white/5 hover:border-blue-500/30 transition-colors">
                                    <div className="flex justify-between items-start mb-1">
                                        <span className="font-bold text-xs text-slate-800 dark:text-slate-200">{p.source}</span>
                                        <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${p.bias < 40 ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' :
                                            p.bias > 60 ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' :
                                                'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                                            }`}>{p.opinion}</span>
                                    </div>
                                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
                                        {p.summary}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="bg-blue-600 rounded-2xl p-6 text-white shadow-xl shadow-blue-500/20">
                        <div className="flex items-center gap-2 mb-4">
                            <MessageSquare size={20} />
                            <h3 className="font-bold">사건 분석 노트</h3>
                        </div>
                        <p className="text-sm text-white/80 leading-relaxed mb-4">
                            AI가 분석한 이 사건의 핵심 쟁점은 "초기 대응의 투명성"입니다. 관련 인물들의 교차 검증을 통해 더 많은 정보를 확인하세요.
                        </p>
                        <button className="w-full py-2 bg-white text-blue-600 rounded-lg text-xs font-black uppercase tracking-widest hover:bg-blue-50 transition-colors">
                            리포트 다운로드
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EventDetail;

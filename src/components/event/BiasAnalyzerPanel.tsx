import { useMemo } from 'react';
import type { ArticlePerspective, ContentionPoint } from '../../types';
import { BarChart2 } from '../../lib/icons';
import { BiasChart, type BiasChartDatum } from '../dashboard/BiasChart';
import { BiasAnalyzer, type AnalysisResult, type PoliticalBias, type NewsSource } from '../../lib/BiasAnalyzer';

interface BiasAnalyzerPanelProps {
    perspectives: ArticlePerspective[];
    articleTitle: string;
    articleSummary: string;
    articleContent: string;
    fallbackScore?: number;
}

interface KeywordTag {
    word: string;
    score: number;
    count: number;
}

interface DashboardAnalysis {
    tiltScore: number;
    polarizationIndex: number;
    avgSentiment: number;
    positiveRatio: number;
    negativeRatio: number;
    dominantLabel: string;
    radarData: BiasChartDatum[];
    keywords: KeywordTag[];
    frameSummary: string[];
    contentionPoint: ContentionPoint;
    leftTopLine: string;
    rightTopLine: string;
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

const toPoliticalBias = (score: number): PoliticalBias => {
    if (score > 55) {
        return 'CONSERVATIVE';
    }

    if (score < 45) {
        return 'PROGRESSIVE';
    }

    return 'NEUTRAL';
};

const sentimentLexicon: Record<string, number> = {
    crisis: -0.8,
    collapse: -0.9,
    failure: -0.7,
    threat: -0.6,
    risk: -0.5,
    growth: 0.6,
    success: 0.8,
    breakthrough: 0.9,
    recovery: 0.7,
    innovation: 0.8,
    위기: -0.8,
    참사: -0.95,
    실패: -0.7,
    충돌: -0.6,
    급등: -0.4,
    안정: 0.6,
    회복: 0.7,
    개선: 0.6,
    혁신: 0.8,
    합의: 0.5,
    대응: 0.2,
};

const stopWords = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'were', 'have', 'has', 'will',
    '및', '에서', '으로', '대한', '하는', '한다', '했다', '이다', '있다', '없는', '관련', '중심', '위한', '대한',
]);

const tokenize = (text: string): string[] =>
    text
        .toLowerCase()
        .replace(/[^a-z0-9\u3131-\u318e\uac00-\ud7a3\s]/g, ' ')
        .split(/\s+/)
        .map((word) => word.trim())
        .filter((word) => word.length > 1 && !stopWords.has(word));

const topKeywords = (text: string): KeywordTag[] => {
    const words = tokenize(text);
    const bag = new Map<string, KeywordTag>();

    words.forEach((word) => {
        const prev = bag.get(word);
        const sentiment = sentimentLexicon[word] ?? 0;
        if (!prev) {
            bag.set(word, { word, score: sentiment, count: 1 });
            return;
        }

        bag.set(word, {
            word,
            score: prev.score + sentiment,
            count: prev.count + 1,
        });
    });

    return [...bag.values()]
        .map((item) => ({ ...item, score: Number((item.score / item.count).toFixed(2)) }))
        .sort((a, b) => (Math.abs(b.score) + b.count * 0.2) - (Math.abs(a.score) + a.count * 0.2))
        .slice(0, 14);
};

const metricByGroup = (group: ArticlePerspective[], mode: 'left' | 'right') => {
    if (group.length === 0) {
        return {
            sentimentIntensity: 20,
            framingLoad: 20,
            certaintyTone: 25,
            policyFocus: 20,
            contextDepth: 20,
            sourceDistance: 20,
        };
    }

    const merged = group.map((item) => `${item.opinion} ${item.summary}`).join(' ');
    const words = tokenize(merged);
    const sentimentWords = words.filter((word) => sentimentLexicon[word] !== undefined);
    const avgAbsSentiment = sentimentWords.length > 0
        ? sentimentWords.reduce((sum, word) => sum + Math.abs(sentimentLexicon[word]), 0) / sentimentWords.length
        : 0.25;

    const certaintyWords = ['must', 'critical', 'urgent', '확정', '반드시', '강조', '불가피'];
    const policyWords = ['policy', 'government', 'regulation', '법안', '정부', '정책', '규제', '예산'];
    const certaintyCount = words.filter((word) => certaintyWords.includes(word)).length;
    const policyCount = words.filter((word) => policyWords.includes(word)).length;
    const numericSignals = (merged.match(/[0-9]+|%/g) || []).length;

    const avgBiasDistance = group.reduce((sum, p) => sum + Math.abs(p.bias - 50), 0) / group.length;

    return {
        sentimentIntensity: clamp(Math.round(avgAbsSentiment * 100), 15, 95),
        framingLoad: clamp(Math.round((certaintyCount / Math.max(1, words.length)) * 1000), 10, 95),
        certaintyTone: clamp(Math.round((certaintyCount + numericSignals) * 8), 12, 95),
        policyFocus: clamp(Math.round((policyCount / Math.max(1, words.length)) * 1200), 15, 95),
        contextDepth: clamp(Math.round((merged.length / Math.max(1, group.length)) / 8), 20, 95),
        sourceDistance: clamp(Math.round(avgBiasDistance * (mode === 'left' ? 1.7 : 1.8)), 15, 95),
    };
};

const buildContentionPoint = (
    summary: string,
    leftView: ArticlePerspective | undefined,
    rightView: ArticlePerspective | undefined,
): ContentionPoint => {
    const fact = summary || '사건의 기본 사실관계가 확인되었습니다.';

    const leftLine = leftView
        ? `${leftView.source}는 ${leftView.opinion} 프레임으로 "${leftView.summary}"를 강조합니다.`
        : '진보 성향 해석 데이터가 부족합니다.';

    const rightLine = rightView
        ? `${rightView.source}는 ${rightView.opinion} 프레임으로 "${rightView.summary}"를 강조합니다.`
        : '보수 성향 해석 데이터가 부족합니다.';

    return {
        fact,
        leftView: leftLine,
        rightView: rightLine,
        aiVerdict: '양측 모두 정책 실행의 리스크와 책임소재를 강조하고 있으나, 사실 판단은 수치·일정·근거 중심 검증이 필요합니다.',
    };
};

export const BiasAnalyzerPanel = ({
    perspectives,
    articleTitle,
    articleSummary,
    articleContent,
    fallbackScore,
}: BiasAnalyzerPanelProps) => {
    const analysis = useMemo<DashboardAnalysis>(() => {
        if (perspectives.length === 0) {
            return {
                tiltScore: fallbackScore ?? 50,
                polarizationIndex: 0,
                avgSentiment: 0,
                positiveRatio: 50,
                negativeRatio: 50,
                dominantLabel: '데이터 부족',
                radarData: [],
                keywords: topKeywords(`${articleTitle} ${articleSummary} ${articleContent}`),
                frameSummary: ['분석 가능한 언론사 관점 데이터가 아직 없습니다.'],
                contentionPoint: {
                    fact: articleSummary,
                    leftView: '진보 관점 데이터 없음',
                    rightView: '보수 관점 데이터 없음',
                    aiVerdict: '추가 기사 수집 후 프레임 비교 정확도가 향상됩니다.',
                },
                leftTopLine: '데이터 없음',
                rightTopLine: '데이터 없음',
            };
        }

        const dynamicSources: NewsSource[] = perspectives.map((perspective, index) => ({
            id: `P-${index}`,
            name: perspective.source,
            baseBias: toPoliticalBias(perspective.bias),
            biasWeight: clamp(Math.abs(perspective.bias - 50) / 50, 0.15, 1),
        }));

        const analyzer = new BiasAnalyzer(dynamicSources);
        const results: AnalysisResult[] = perspectives.map((perspective, index) =>
            analyzer.analyzeArticle({
                id: `A-${index}`,
                title: perspective.opinion,
                content: `${perspective.opinion} ${perspective.summary}`,
                sourceId: `P-${index}`,
                timestamp: new Date(),
                keywords: [],
            }),
        );

        const avgBiasScore = results.reduce((sum, r) => sum + r.biasScore, 0) / results.length;
        const tiltScore = clamp(Math.round(((avgBiasScore + 1) / 2) * 100), 0, 100);
        const avgSentiment = Number((results.reduce((sum, r) => sum + r.sentimentScore, 0) / results.length).toFixed(2));
        const dominantLabel = tiltScore > 58 ? 'Conservative Tilt' : tiltScore < 42 ? 'Progressive Tilt' : 'Balanced';

        const joinedText = perspectives.map((p) => `${p.opinion} ${p.summary}`).join(' ');
        const keywords = topKeywords(`${joinedText} ${articleTitle} ${articleSummary}`);
        const positiveKeywords = keywords.filter((keyword) => keyword.score > 0.12).length;
        const negativeKeywords = keywords.filter((keyword) => keyword.score < -0.12).length;
        const totalScored = Math.max(1, positiveKeywords + negativeKeywords);

        const leftGroup = perspectives.filter((p) => p.bias < 50);
        const rightGroup = perspectives.filter((p) => p.bias >= 50);

        const leftMetrics = metricByGroup(leftGroup, 'left');
        const rightMetrics = metricByGroup(rightGroup, 'right');

        const radarData: BiasChartDatum[] = [
            { subject: 'Sentiment', left: leftMetrics.sentimentIntensity, right: rightMetrics.sentimentIntensity },
            { subject: 'Framing', left: leftMetrics.framingLoad, right: rightMetrics.framingLoad },
            { subject: 'Certainty', left: leftMetrics.certaintyTone, right: rightMetrics.certaintyTone },
            { subject: 'Policy', left: leftMetrics.policyFocus, right: rightMetrics.policyFocus },
            { subject: 'Context', left: leftMetrics.contextDepth, right: rightMetrics.contextDepth },
            { subject: 'Distance', left: leftMetrics.sourceDistance, right: rightMetrics.sourceDistance },
        ];

        const frameSummary = perspectives.map((perspective) => {
            const side = perspective.bias > 60 ? 'Right' : perspective.bias < 40 ? 'Left' : 'Center';
            const defaultFrame = `${perspective.source}는 ${perspective.opinion} 프레임으로 사건의 인과관계를 해석합니다.`;
            return `${side} | ${perspective.aiFrameSummary ?? perspective.frame ?? defaultFrame}`;
        });

        const leftTop = leftGroup.sort((a, b) => a.bias - b.bias)[0];
        const rightTop = rightGroup.sort((a, b) => b.bias - a.bias)[0];

        const contentionPoint = buildContentionPoint(articleSummary, leftTop, rightTop);

        return {
            tiltScore,
            polarizationIndex: analyzer.calculateBiasIndex(results),
            avgSentiment,
            positiveRatio: Math.round((positiveKeywords / totalScored) * 100),
            negativeRatio: Math.round((negativeKeywords / totalScored) * 100),
            dominantLabel,
            radarData,
            keywords,
            frameSummary,
            contentionPoint,
            leftTopLine: leftTop ? `${leftTop.source}: ${leftTop.summary}` : 'Left 프레임 데이터 부족',
            rightTopLine: rightTop ? `${rightTop.source}: ${rightTop.summary}` : 'Right 프레임 데이터 부족',
        };
    }, [perspectives, articleTitle, articleSummary, articleContent, fallbackScore]);

    return (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 md:p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3 mb-5">
                <h2 className="font-black text-sm text-slate-900 dark:text-slate-100 uppercase tracking-[0.14em] flex items-center gap-2">
                    <BarChart2 size={16} className="text-blue-600 dark:text-blue-400" /> AI Insight
                </h2>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-1 rounded">
                    Neural Analysis
                </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3">
                    <p className="text-[10px] uppercase text-slate-500 tracking-widest mb-1">Tilt Score</p>
                    <p className="text-2xl font-black text-slate-900 dark:text-slate-100">{analysis.tiltScore}</p>
                    <p className="text-[11px] text-blue-700 dark:text-blue-300 mt-1">{analysis.dominantLabel}</p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3">
                    <p className="text-[10px] uppercase text-slate-500 tracking-widest mb-1">Polarization</p>
                    <p className="text-2xl font-black text-rose-600 dark:text-rose-300">{analysis.polarizationIndex}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Out of 100</p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3">
                    <p className="text-[10px] uppercase text-slate-500 tracking-widest mb-1">Sentiment</p>
                    <p className="text-2xl font-black text-slate-900 dark:text-slate-100">{analysis.avgSentiment}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">-1 to +1</p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3">
                    <p className="text-[10px] uppercase text-slate-500 tracking-widest mb-1">Tone Split</p>
                    <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">Positive {analysis.positiveRatio}%</p>
                    <p className="text-sm font-bold text-rose-700 dark:text-rose-300">Negative {analysis.negativeRatio}%</p>
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 mb-6">
                <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#020817] p-3">
                    <BiasChart
                        data={analysis.radarData}
                        leftLabel="Left/Progressive Frame"
                        rightLabel="Right/Conservative Frame"
                    />
                </div>
                <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 p-4">
                    <h3 className="text-xs uppercase tracking-widest text-slate-700 dark:text-slate-300 font-black mb-3">Frame Difference</h3>
                    <div className="space-y-2">
                        {analysis.frameSummary.slice(0, 4).map((line, idx) => (
                            <p key={`${line}-${idx}`} className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 bg-white dark:bg-slate-900/60">
                                {line}
                            </p>
                        ))}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div className="rounded-xl border border-blue-200 dark:border-sky-500/35 bg-blue-50/80 dark:bg-sky-950/20 p-4">
                    <p className="text-[11px] uppercase font-black tracking-widest text-blue-700 dark:text-sky-300 mb-2">VS Left View</p>
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{analysis.leftTopLine}</p>
                </div>
                <div className="rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50/80 dark:bg-rose-950/20 p-4">
                    <p className="text-[11px] uppercase font-black tracking-widest text-rose-700 dark:text-rose-300 mb-2">VS Right View</p>
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{analysis.rightTopLine}</p>
                </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 p-4 mb-6">
                <h3 className="text-xs uppercase tracking-widest text-slate-700 dark:text-slate-300 font-black mb-3">Keywords Cloud</h3>
                <div className="flex flex-wrap gap-2">
                    {analysis.keywords.length === 0 && <span className="text-sm text-slate-500 dark:text-slate-500">No keyword signals</span>}
                    {analysis.keywords.map((keyword) => {
                        const colorClass = keyword.score > 0.1
                            ? 'border-emerald-500/40 text-emerald-300 bg-emerald-500/10'
                            : keyword.score < -0.1
                                ? 'border-rose-500/40 text-rose-300 bg-rose-500/10'
                                : 'border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800/70';

                        return (
                            <span
                                key={keyword.word}
                                className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${colorClass}`}
                                title={`count ${keyword.count} | score ${keyword.score}`}
                            >
                                {keyword.word}
                            </span>
                        );
                    })}
                </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="grid grid-cols-1 md:grid-cols-4 text-xs font-black uppercase tracking-widest text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-700">
                    <div className="p-3">Fact</div>
                    <div className="p-3">Left View</div>
                    <div className="p-3">Right View</div>
                    <div className="p-3">AI Verdict</div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 text-sm">
                    <div className="p-3 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950/70">{analysis.contentionPoint.fact}</div>
                    <div className="p-3 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 text-blue-700 dark:text-sky-200 bg-blue-50 dark:bg-sky-950/20">{analysis.contentionPoint.leftView}</div>
                    <div className="p-3 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/20">{analysis.contentionPoint.rightView}</div>
                    <div className="p-3 text-emerald-700 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/20">{analysis.contentionPoint.aiVerdict}</div>
                </div>
            </div>
        </section>
    );
};

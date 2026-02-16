import { useMemo } from 'react';
import type { ArticlePerspective } from '../../types';
import { BarChart2 } from '../../lib/icons';
import { BiasMeter } from '../common/Visuals';
import { BiasAnalyzer, MOCK_SOURCES, type AnalysisResult, type PoliticalBias, type NewsSource } from '../../lib/BiasAnalyzer';

interface BiasAnalyzerPanelProps {
    perspectives: ArticlePerspective[];
    fallbackScore?: number;
    fallbackLabel?: string;
}

interface BiasSummary {
    tiltScore: number;
    polarizationIndex: number;
    averageSentiment: number;
    dominantLabel: string;
}

const toPoliticalBias = (score: number): PoliticalBias => {
    if (score > 55) {
        return 'CONSERVATIVE';
    }

    if (score < 45) {
        return 'PROGRESSIVE';
    }

    return 'NEUTRAL';
};

const summarizeResults = (results: AnalysisResult[]): BiasSummary => {
    if (results.length === 0) {
        return {
            tiltScore: 50,
            polarizationIndex: 0,
            averageSentiment: 0,
            dominantLabel: '중립',
        };
    }

    const averageBiasScore =
        results.reduce((acc, result) => acc + result.biasScore, 0) / results.length;
    const averageSentiment =
        results.reduce((acc, result) => acc + result.sentimentScore, 0) / results.length;
    const tiltScore = Math.round(((averageBiasScore + 1) / 2) * 100);

    const dominantLabel =
        tiltScore > 58 ? '보수 우세' : tiltScore < 42 ? '진보 우세' : '균형';

    return {
        tiltScore,
        polarizationIndex: 0,
        averageSentiment: Number(averageSentiment.toFixed(2)),
        dominantLabel,
    };
};

export const BiasAnalyzerPanel = ({ perspectives, fallbackScore, fallbackLabel }: BiasAnalyzerPanelProps) => {
    const analysis = useMemo(() => {
        if (perspectives.length === 0) {
            return null;
        }

        const dynamicSources: NewsSource[] = perspectives.map((perspective, index) => ({
            id: `P-${index}`,
            name: perspective.source,
            baseBias: toPoliticalBias(perspective.bias),
            biasWeight: Math.min(1, Math.abs(perspective.bias - 50) / 50),
        }));

        const analyzer = new BiasAnalyzer(dynamicSources.length > 0 ? dynamicSources : MOCK_SOURCES);

        const results = perspectives.map((perspective, index) =>
            analyzer.analyzeArticle({
                id: `A-${index}`,
                title: perspective.opinion,
                content: `${perspective.opinion} ${perspective.summary}`,
                sourceId: `P-${index}`,
                timestamp: new Date(),
                keywords: [],
            }),
        );

        const summary = summarizeResults(results);
        summary.polarizationIndex = analyzer.calculateBiasIndex(results);
        return summary;
    }, [perspectives]);

    const score = analysis?.tiltScore ?? fallbackScore ?? 50;
    const label = analysis?.dominantLabel ?? fallbackLabel ?? '중립';
    const polarization = analysis?.polarizationIndex ?? 0;
    const averageSentiment = analysis?.averageSentiment ?? 0;

    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
            <h3 className="font-black text-sm text-slate-900 dark:text-white uppercase mb-4 tracking-wider flex items-center gap-2">
                <BarChart2 size={16} /> 편향 분석기
            </h3>

            <BiasMeter score={score} label={label} />

            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700/50">
                    <p className="text-slate-500 mb-1">Polarization</p>
                    <p className="font-bold text-slate-900 dark:text-white">{polarization} / 100</p>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700/50">
                    <p className="text-slate-500 mb-1">Sentiment</p>
                    <p className="font-bold text-slate-900 dark:text-white">{averageSentiment}</p>
                </div>
            </div>
        </div>
    );
};

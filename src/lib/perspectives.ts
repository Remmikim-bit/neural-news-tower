import type { ArticlePerspective, NewsArticle } from '../types';

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

const buildGeneratedPerspectives = (article: NewsArticle): ArticlePerspective[] => {
    const base = clamp(article.bias, 0, 100);
    const summary = article.summary || article.title;

    return [
        {
            source: `${article.source} Analysis Desk`,
            sourceId: `${article.source.toLowerCase().replace(/\s+/g, '-')}-desk`,
            opinion: '핵심 사실 중심',
            summary: `${summary}에 대해 사실 확인 중심으로 보도하며 주요 수치와 일정 위주로 정리합니다.`,
            link: article.sourceUrl || '#',
            bias: clamp(Math.round((base + 50) / 2), 40, 60),
        },
        {
            source: 'Public Watch',
            sourceId: 'public-watch',
            opinion: base >= 55 ? '정책 비판' : '정책 검증',
            summary: `${summary}의 정책 효과와 실행 리스크를 점검하며 이해관계자 간 충돌 가능성을 강조합니다.`,
            link: '#',
            bias: clamp(base + 18, 0, 100),
        },
        {
            source: 'Civic Lens',
            sourceId: 'civic-lens',
            opinion: base <= 45 ? '사회적 영향' : '균형 관점',
            summary: `${summary}가 시민과 현장에 미치는 파급효과를 중심으로 사회적 맥락을 보완합니다.`,
            link: '#',
            bias: clamp(base - 18, 0, 100),
        },
    ];
};

export const ensureArticlePerspectives = (article: NewsArticle): NewsArticle => {
    if (article.perspectives && article.perspectives.length > 0) {
        return article;
    }

    return {
        ...article,
        perspectives: buildGeneratedPerspectives(article),
    };
};


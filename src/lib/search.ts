import type { NewsArticle } from '../types';

export interface RankedArticle {
    article: NewsArticle;
    score: number;
}

const normalize = (value: string): string => value.trim().toLowerCase();

const toTokens = (query: string): string[] =>
    normalize(query)
        .split(/\s+/)
        .filter(Boolean);

export const rankArticlesByQuery = (articles: NewsArticle[], query: string): RankedArticle[] => {
    const normalizedQuery = normalize(query);
    const tokens = toTokens(query);

    if (!normalizedQuery || tokens.length === 0) {
        return [];
    }

    const ranked = articles
        .map((article) => {
            const title = normalize(article.title);
            const summary = normalize(article.summary);
            const source = normalize(article.source);
            const category = normalize(article.category);
            const tags = article.tags.map(normalize);
            const entities = article.entities.map(normalize);

            let score = 0;

            if (title.includes(normalizedQuery)) {
                score += 20;
            }
            if (summary.includes(normalizedQuery)) {
                score += 10;
            }

            tokens.forEach((token) => {
                if (title.includes(token)) {
                    score += 8;
                }
                if (summary.includes(token)) {
                    score += 4;
                }
                if (source.includes(token)) {
                    score += 4;
                }
                if (category.includes(token)) {
                    score += 3;
                }
                if (tags.some((tag) => tag.includes(token))) {
                    score += 5;
                }
                if (entities.some((entity) => entity.includes(token))) {
                    score += 3;
                }
            });

            return { article, score };
        })
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score);

    return ranked;
};

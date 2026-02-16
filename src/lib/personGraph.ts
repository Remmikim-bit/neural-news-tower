import type { GraphData, GraphLink, GraphNode, NewsArticle } from '../types';
import { EntityType } from '../types';

const NON_PERSON_KEYWORDS = [
    '정부',
    '위원회',
    '의회',
    '청',
    '부',
    '법원',
    '은행',
    '연준',
    'assembly',
    'commission',
    'agency',
    'ministry',
    'inc',
    'corp',
    'committee',
];

const looksLikePerson = (name: string): boolean => {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
        return false;
    }

    const lower = trimmed.toLowerCase();
    if (NON_PERSON_KEYWORDS.some((keyword) => lower.includes(keyword))) {
        return false;
    }

    const englishNamePattern = /^[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3}$/;
    const koreanTitlePattern = /(대통령|총리|장관|의장|후보|대표|시장)$/;

    return englishNamePattern.test(trimmed) || koreanTitlePattern.test(trimmed);
};

export const buildPersonGraphData = (articles: NewsArticle[]): GraphData => {
    const frequencyMap = new Map<string, number>();
    const coOccurrenceMap = new Map<string, number>();

    articles.forEach((article) => {
        const persons = [...new Set(article.entities.filter(looksLikePerson))];

        persons.forEach((person) => {
            frequencyMap.set(person, (frequencyMap.get(person) ?? 0) + 1);
        });

        for (let i = 0; i < persons.length; i += 1) {
            for (let j = i + 1; j < persons.length; j += 1) {
                const pair = [persons[i], persons[j]].sort().join('||');
                coOccurrenceMap.set(pair, (coOccurrenceMap.get(pair) ?? 0) + 1);
            }
        }
    });

    const nodes: GraphNode[] = [...frequencyMap.entries()].map(([name, freq]) => ({
        id: `person:${name}`,
        name,
        type: EntityType.PERSON,
        val: 3 + Math.log2(freq + 1) * 4,
        color: '#38bdf8',
    }));

    const links: GraphLink[] = [...coOccurrenceMap.entries()].map(([pair, weight]) => {
        const [left, right] = pair.split('||');
        return {
            source: `person:${left}`,
            target: `person:${right}`,
            width: Math.max(1, Math.sqrt(weight) * 1.4),
        };
    });

    return { nodes, links };
};

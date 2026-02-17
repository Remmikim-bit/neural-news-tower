import { ArticleCategory } from '../types';

export const SUPPORTED_LOCALES = ['ko', 'en'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const CONFIG = {
    defaultLang: 'ko' as SupportedLocale,
    theme: {
        fontSerif: 'font-serif',
        fontSans: 'font-sans',
    }
};

export const LABELS = {
    ko: {
        siteTitle: "NEURAL NEWS",
        siteSubtitle: "Veritas Vincit",
        nav: ["정치", "경제", "기술", "세계", "오피니언", "과학", "문화", "환경"],
        biasScore: "미디어 편향 지수",
        trendKeyword: "실시간 트렌드",
        tickerLabel: "속보",
        sourceCheck: "출처 검증됨",
        mapLabel: "관련 지역",
        networkLabel: "엔티티 관계도",
        biasLeft: "진보 성향",
        biasRight: "보수 성향",
        biasCenter: "중립",
        backToList: "목록으로 돌아가기",
        search: "검색",
        searchPlaceholder: "뉴스 검색...",
        close: "닫기",
        bookmark: "북마크",
        share: "공유",
        print: "인쇄",
        subscribe: "구독하기",
        subscribeEmail: "이메일 주소",
        perspectives: "언론사별 시각",
        linkCopied: "링크가 복사되었습니다",
        joinNow: "지금 가입",
        filter: "필터",
        sort: "정렬",
        allCategories: "전체",
        sortByImpact: "영향력순",
        sortByDate: "최신순",
        sortByPopularity: "인기순",
        bookmarked: "북마크됨",
        searchTip: "팁: 키워드, 카테고리, 출처 등으로 검색할 수 있습니다.",
    },
    en: {
        siteTitle: "NEURAL NEWS",
        siteSubtitle: "Veritas Vincit",
        nav: ["Politics", "Economy", "Tech", "World", "Opinion", "Science", "Culture", "Environment"],
        biasScore: "Media Bias Index",
        trendKeyword: "Trending Now",
        tickerLabel: "BREAKING",
        sourceCheck: "Verified Sources",
        mapLabel: "Geospatial Context",
        networkLabel: "Entity Network",
        biasLeft: "Left Leaning",
        biasRight: "Right Leaning",
        biasCenter: "Center",
        backToList: "Back to Feed",
        search: "Search",
        searchPlaceholder: "Search news...",
        close: "Close",
        bookmark: "Bookmark",
        share: "Share",
        print: "Print",
        subscribe: "Subscribe",
        perspectives: "Perspectives",
        linkCopied: "Link copied",
        subscribeEmail: "Email address",
        joinNow: "JOIN NOW",
        filter: "Filter",
        sort: "Sort",
        allCategories: "All",
        sortByImpact: "Impact",
        sortByDate: "Latest",
        sortByPopularity: "Popular",
        bookmarked: "Bookmarked",
        searchTip: "Tip: Search by keyword, category, or source.",
    }
} as const;

export const getText = (locale: SupportedLocale) => LABELS[locale] ?? LABELS.en;

export const CATEGORY_ORDER: ArticleCategory[] = [
    ArticleCategory.POLITICS,
    ArticleCategory.ECONOMY,
    ArticleCategory.TECH,
    ArticleCategory.WORLD,
    ArticleCategory.OPINION,
    ArticleCategory.SCIENCE,
    ArticleCategory.CULTURE,
    ArticleCategory.ENVIRONMENT,
];

export const getNavItems = (locale: SupportedLocale) => {
    const labels = getText(locale).nav;
    return CATEGORY_ORDER.map((category, index) => ({
        category,
        label: labels[index] ?? String(category),
    }));
};

const BREAKING_NEWS_BY_LOCALE: Record<SupportedLocale, string[]> = {
    ko: [
        "2026 지방선거: 서울시장 후보 토론회 생중계 중",
        "삼성전자, 3nm 공정 수율 85% 달성 공식 발표",
        "국회, 'AI 기본법' 본회의 통과... 세계 최초 포괄적 규제",
        "한국형 달 탐사선 다누리 2호, 궤도 진입 성공",
        "속보: 수도권 광역급행철도(GTX-B) 전 구간 개통식"
    ],
    en: [
        "2026 Local Elections: Seoul mayoral debate underway",
        "Samsung confirms 85% yield on 3nm process",
        "National Assembly passes comprehensive AI Framework Act",
        "Korea's Danuri-2 lunar probe enters target orbit",
        "Breaking: GTX-B metropolitan express line fully opens"
    ],
};

export const getBreakingNewsItems = (locale: SupportedLocale): string[] =>
    BREAKING_NEWS_BY_LOCALE[locale] ?? BREAKING_NEWS_BY_LOCALE.en;

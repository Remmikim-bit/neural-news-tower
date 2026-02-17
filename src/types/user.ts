import { type ArticleCategory } from './article';
import type { SupportedLocale } from '../config/constants';

export interface User {
    id: string;
    email: string;
    name?: string;
    preferences: UserPreferences;
    bookmarks: string[];
    readHistory: ReadHistoryItem[];
    createdAt: string;
    lastLoginAt?: string;
}

export interface UserPreferences {
    language: string;
    theme: 'light' | 'dark' | 'auto';
    notifications: {
        email: boolean;
        push: boolean;
        categories: ArticleCategory[];
    };
    interests: string[];
    blockedSources?: string[];
}

export interface PersonalizationSettings {
    locale: SupportedLocale;
    theme: 'light' | 'dark' | 'auto';
    interestedCategories: ArticleCategory[];
    blockedSources: string[];
    updatedAt?: string;
}

export const DEFAULT_PERSONALIZATION_SETTINGS: PersonalizationSettings = {
    locale: 'ko',
    theme: 'auto',
    interestedCategories: [],
    blockedSources: [],
};

export interface ReadHistoryItem {
    articleId: string;
    readAt: string;
    readDuration: number;
    scrollDepth: number;
}

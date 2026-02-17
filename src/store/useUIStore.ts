import { create } from 'zustand';
import { ArticleCategory, SortOption } from '../types';
import type { SupportedLocale } from '../config/constants';
import { CONFIG } from '../config/constants';

const BOOKMARK_STORAGE_KEY = 'nn.bookmarks.v1';
const LOCALE_STORAGE_KEY = 'nn.locale.v1';
const THEME_STORAGE_KEY = 'nn.theme.v1';
const LEGACY_THEME_STORAGE_KEY = 'theme';

const readBookmarkIds = (): Set<string> => {
    if (typeof window === 'undefined') {
        return new Set<string>();
    }

    const raw = localStorage.getItem(BOOKMARK_STORAGE_KEY);
    if (!raw) {
        return new Set<string>();
    }

    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
            return new Set<string>();
        }

        return new Set(parsed.filter((value): value is string => typeof value === 'string'));
    } catch {
        return new Set<string>();
    }
};

const persistBookmarkIds = (bookmarkIds: Set<string>): void => {
    if (typeof window === 'undefined') {
        return;
    }

    localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify([...bookmarkIds]));
};

const readLocale = (): SupportedLocale => {
    if (typeof window === 'undefined') {
        return CONFIG.defaultLang;
    }

    const raw = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (raw === 'ko' || raw === 'en') {
        return raw;
    }

    return CONFIG.defaultLang;
};

const getSystemTheme = (): 'dark' | 'light' => {
    if (typeof window === 'undefined') {
        return 'light';
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const readTheme = (): 'dark' | 'light' => {
    if (typeof window === 'undefined') {
        return 'light';
    }

    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') {
        return stored;
    }

    const legacy = localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
    if (legacy === 'dark' || legacy === 'light') {
        localStorage.setItem(THEME_STORAGE_KEY, legacy);
        localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
        return legacy;
    }

    return getSystemTheme();
};

const applyThemeClass = (theme: 'dark' | 'light'): void => {
    if (typeof window === 'undefined') {
        return;
    }

    if (theme === 'dark') {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }
    document.documentElement.style.colorScheme = theme;
};

const initialTheme = readTheme();
applyThemeClass(initialTheme);

interface UIState {
    isDarkMode: boolean;
    searchModalOpen: boolean;
    menuOpen: boolean;
    activeCategory: ArticleCategory | null;
    locale: SupportedLocale;
    searchQuery: string;
    sortBy: SortOption;
    bookmarks: Set<string>;

    toggleDarkMode: () => void;
    setSearchModalOpen: (open: boolean) => void;
    setMenuOpen: (open: boolean) => void;
    setActiveCategory: (category: ArticleCategory | null) => void;
    setLocale: (locale: SupportedLocale) => void;
    setSearchQuery: (query: string) => void;
    setSortBy: (sort: SortOption) => void;
    toggleBookmark: (id: string) => void;
    isBookmarked: (id: string) => boolean;
}

export const useUIStore = create<UIState>((set, get) => ({
    isDarkMode: initialTheme === 'dark',
    searchModalOpen: false,
    menuOpen: false,
    activeCategory: null,
    locale: readLocale(),
    searchQuery: '',
    sortBy: SortOption.IMPACT,
    bookmarks: readBookmarkIds(),

    toggleDarkMode: () => set((state) => {
        const nextMode = !state.isDarkMode;
        if (nextMode) {
            applyThemeClass('dark');
            localStorage.setItem(THEME_STORAGE_KEY, 'dark');
            localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
        } else {
            applyThemeClass('light');
            localStorage.setItem(THEME_STORAGE_KEY, 'light');
            localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
        }
        return { isDarkMode: nextMode };
    }),
    setSearchModalOpen: (open) => set({ searchModalOpen: open }),
    setMenuOpen: (open) => set({ menuOpen: open }),
    setActiveCategory: (category) => set({ activeCategory: category }),
    setLocale: (locale) => {
        if (typeof window !== 'undefined') {
            localStorage.setItem(LOCALE_STORAGE_KEY, locale);
        }
        set({ locale });
    },
    setSearchQuery: (query) => set({ searchQuery: query }),
    setSortBy: (sort) => set({ sortBy: sort }),
    toggleBookmark: (id) => set((state) => {
        const next = new Set(state.bookmarks);
        if (next.has(id)) {
            next.delete(id);
        } else {
            next.add(id);
        }
        persistBookmarkIds(next);
        return { bookmarks: next };
    }),
    isBookmarked: (id) => get().bookmarks.has(id),
}));

import { create } from 'zustand';
import { ArticleCategory, SortOption } from '../types';

const BOOKMARK_STORAGE_KEY = 'nn.bookmarks.v1';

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

interface UIState {
    isDarkMode: boolean;
    searchModalOpen: boolean;
    menuOpen: boolean;
    activeCategory: ArticleCategory | null;
    searchQuery: string;
    sortBy: SortOption;
    bookmarks: Set<string>;

    toggleDarkMode: () => void;
    setSearchModalOpen: (open: boolean) => void;
    setMenuOpen: (open: boolean) => void;
    setActiveCategory: (category: ArticleCategory | null) => void;
    setSearchQuery: (query: string) => void;
    setSortBy: (sort: SortOption) => void;
    toggleBookmark: (id: string) => void;
    isBookmarked: (id: string) => boolean;
}

export const useUIStore = create<UIState>((set, get) => ({
    isDarkMode: typeof window !== 'undefined' ? (
        document.documentElement.classList.contains('dark') ||
        localStorage.getItem('theme') === 'dark'
    ) : false,
    searchModalOpen: false,
    menuOpen: false,
    activeCategory: null,
    searchQuery: '',
    sortBy: SortOption.IMPACT,
    bookmarks: readBookmarkIds(),

    toggleDarkMode: () => set((state) => {
        const nextMode = !state.isDarkMode;
        if (nextMode) {
            document.documentElement.classList.add('dark');
            localStorage.setItem('theme', 'dark');
        } else {
            document.documentElement.classList.remove('dark');
            localStorage.setItem('theme', 'light');
        }
        return { isDarkMode: nextMode };
    }),
    setSearchModalOpen: (open) => set({ searchModalOpen: open }),
    setMenuOpen: (open) => set({ menuOpen: open }),
    setActiveCategory: (category) => set({ activeCategory: category }),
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

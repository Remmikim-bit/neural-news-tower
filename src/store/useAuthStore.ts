import { create } from 'zustand';
import type { AuthState } from '../types/auth';
import { getCurrentUser, signInWithPassword, signOut, signUpWithPassword } from '../lib/auth';
import { fetchUserPreferences, upsertUserPreferences } from '../lib/userPreferences';
import type { PersonalizationSettings } from '../types/user';

const AUTH_ACCESS_TOKEN_KEY = 'nn.auth.access_token';
const AUTH_REFRESH_TOKEN_KEY = 'nn.auth.refresh_token';

interface AuthActions {
    hydrate: () => Promise<void>;
    signIn: (email: string, password: string) => Promise<void>;
    signUp: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    loadPreferences: () => Promise<void>;
    savePreferences: (preferences: PersonalizationSettings) => Promise<void>;
    clearError: () => void;
}

const persistTokens = (accessToken: string, refreshToken: string) => {
    if (typeof window === 'undefined') {
        return;
    }
    localStorage.setItem(AUTH_ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(AUTH_REFRESH_TOKEN_KEY, refreshToken);
};

const readTokens = (): { accessToken: string | null; refreshToken: string | null } => {
    if (typeof window === 'undefined') {
        return { accessToken: null, refreshToken: null };
    }

    return {
        accessToken: localStorage.getItem(AUTH_ACCESS_TOKEN_KEY),
        refreshToken: localStorage.getItem(AUTH_REFRESH_TOKEN_KEY),
    };
};

const clearTokens = () => {
    if (typeof window === 'undefined') {
        return;
    }

    localStorage.removeItem(AUTH_ACCESS_TOKEN_KEY);
    localStorage.removeItem(AUTH_REFRESH_TOKEN_KEY);
};

export const useAuthStore = create<AuthState & AuthActions>((set, get) => ({
    status: 'idle',
    user: null,
    preferences: null,
    accessToken: null,
    refreshToken: null,
    error: null,

    hydrate: async () => {
        const { accessToken, refreshToken } = readTokens();
        if (!accessToken) {
            set({ status: 'unauthenticated', user: null, preferences: null, accessToken: null, refreshToken: null });
            return;
        }

        set({ status: 'loading', error: null });
        try {
            const user = await getCurrentUser(accessToken);
            const preferences = await fetchUserPreferences(accessToken, user.id);
            set({ status: 'authenticated', user, preferences, accessToken, refreshToken });
        } catch {
            clearTokens();
            set({ status: 'unauthenticated', user: null, preferences: null, accessToken: null, refreshToken: null });
        }
    },

    signIn: async (email, password) => {
        set({ status: 'loading', error: null });
        try {
            const session = await signInWithPassword(email, password);
            persistTokens(session.accessToken, session.refreshToken);
            const preferences = await fetchUserPreferences(session.accessToken, session.user.id);
            set({
                status: 'authenticated',
                user: session.user,
                preferences,
                accessToken: session.accessToken,
                refreshToken: session.refreshToken,
                error: null,
            });
        } catch (err) {
            set({
                status: 'unauthenticated',
                preferences: null,
                error: err instanceof Error ? err.message : 'Sign in failed.',
            });
            throw err;
        }
    },

    signUp: async (email, password) => {
        set({ status: 'loading', error: null });
        try {
            const session = await signUpWithPassword(email, password);
            persistTokens(session.accessToken, session.refreshToken);
            const preferences = await fetchUserPreferences(session.accessToken, session.user.id);
            set({
                status: 'authenticated',
                user: session.user,
                preferences,
                accessToken: session.accessToken,
                refreshToken: session.refreshToken,
                error: null,
            });
        } catch (err) {
            set({
                status: 'unauthenticated',
                preferences: null,
                error: err instanceof Error ? err.message : 'Sign up failed.',
            });
            throw err;
        }
    },

    logout: async () => {
        const { accessToken } = get();
        set({ status: 'loading', error: null });

        try {
            if (accessToken) {
                await signOut(accessToken);
            }
        } finally {
            clearTokens();
            set({ status: 'unauthenticated', user: null, preferences: null, accessToken: null, refreshToken: null, error: null });
        }
    },

    loadPreferences: async () => {
        const { accessToken, user } = get();
        if (!accessToken || !user) {
            return;
        }

        const preferences = await fetchUserPreferences(accessToken, user.id);
        set({ preferences });
    },

    savePreferences: async (preferences) => {
        const { accessToken, user } = get();
        if (!accessToken || !user) {
            throw new Error('Cannot save preferences without an authenticated user.');
        }

        const saved = await upsertUserPreferences(accessToken, user.id, preferences);
        set({ preferences: saved ?? preferences });
    },

    clearError: () => set({ error: null }),
}));

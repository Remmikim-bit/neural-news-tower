import { create } from 'zustand';
import type { AuthState } from '../types/auth';
import { getCurrentUser, signInWithPassword, signOut, signUpWithPassword } from '../lib/auth';

const AUTH_ACCESS_TOKEN_KEY = 'nn.auth.access_token';
const AUTH_REFRESH_TOKEN_KEY = 'nn.auth.refresh_token';

interface AuthActions {
    hydrate: () => Promise<void>;
    signIn: (email: string, password: string) => Promise<void>;
    signUp: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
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
    accessToken: null,
    refreshToken: null,
    error: null,

    hydrate: async () => {
        const { accessToken, refreshToken } = readTokens();
        if (!accessToken) {
            set({ status: 'unauthenticated', user: null, accessToken: null, refreshToken: null });
            return;
        }

        set({ status: 'loading', error: null });
        try {
            const user = await getCurrentUser(accessToken);
            set({ status: 'authenticated', user, accessToken, refreshToken });
        } catch {
            clearTokens();
            set({ status: 'unauthenticated', user: null, accessToken: null, refreshToken: null });
        }
    },

    signIn: async (email, password) => {
        set({ status: 'loading', error: null });
        try {
            const session = await signInWithPassword(email, password);
            persistTokens(session.accessToken, session.refreshToken);
            set({
                status: 'authenticated',
                user: session.user,
                accessToken: session.accessToken,
                refreshToken: session.refreshToken,
                error: null,
            });
        } catch (err) {
            set({
                status: 'unauthenticated',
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
            set({
                status: 'authenticated',
                user: session.user,
                accessToken: session.accessToken,
                refreshToken: session.refreshToken,
                error: null,
            });
        } catch (err) {
            set({
                status: 'unauthenticated',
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
            set({ status: 'unauthenticated', user: null, accessToken: null, refreshToken: null, error: null });
        }
    },

    clearError: () => set({ error: null }),
}));

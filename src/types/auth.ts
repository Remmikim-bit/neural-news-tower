import type { PersonalizationSettings } from './user';

export interface AuthUser {
    id: string;
    email?: string;
    role?: string;
}

export interface AuthSession {
    accessToken: string;
    refreshToken: string;
    expiresIn?: number;
    tokenType?: string;
    user: AuthUser;
}

export interface AuthState {
    status: 'idle' | 'loading' | 'authenticated' | 'unauthenticated';
    user: AuthUser | null;
    preferences: PersonalizationSettings | null;
    accessToken: string | null;
    refreshToken: string | null;
    error: string | null;
}

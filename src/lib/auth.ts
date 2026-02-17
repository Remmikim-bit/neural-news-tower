import type { AuthSession, AuthUser } from '../types/auth';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

interface SupabaseAuthResponse {
    access_token: string;
    refresh_token: string;
    expires_in?: number;
    token_type?: string;
    user: AuthUser;
}

const assertAuthConfig = () => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
        throw new Error('Supabase auth config missing. Check VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY.');
    }
};

const authHeaders = (accessToken?: string): HeadersInit => {
    assertAuthConfig();

    return {
        apikey: SUPABASE_ANON_KEY,
        Authorization: accessToken ? `Bearer ${accessToken}` : `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
    };
};

const mapSession = (response: SupabaseAuthResponse): AuthSession => ({
    accessToken: response.access_token,
    refreshToken: response.refresh_token,
    expiresIn: response.expires_in,
    tokenType: response.token_type,
    user: response.user,
});

const throwOnError = async (res: Response, fallback: string): Promise<void> => {
    if (res.ok) {
        return;
    }

    const detail = await res.text();
    throw new Error(detail || fallback);
};

export async function signInWithPassword(email: string, password: string): Promise<AuthSession> {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ email, password }),
    });

    await throwOnError(res, 'Failed to sign in.');
    const data = (await res.json()) as SupabaseAuthResponse;
    return mapSession(data);
}

export async function signUpWithPassword(email: string, password: string): Promise<AuthSession> {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ email, password }),
    });

    await throwOnError(res, 'Failed to sign up.');
    const data = (await res.json()) as SupabaseAuthResponse;
    return mapSession(data);
}

export async function signOut(accessToken: string): Promise<void> {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
        method: 'POST',
        headers: authHeaders(accessToken),
    });

    await throwOnError(res, 'Failed to sign out.');
}

export async function getCurrentUser(accessToken: string): Promise<AuthUser> {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        method: 'GET',
        headers: authHeaders(accessToken),
    });

    await throwOnError(res, 'Failed to get current user.');
    return (await res.json()) as AuthUser;
}

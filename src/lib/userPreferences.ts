import type { ArticleCategory } from '../types/article';
import type { PersonalizationSettings } from '../types/user';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

interface UserPreferenceRow {
    user_id: string;
    preferred_locale: 'ko' | 'en';
    preferred_theme: 'light' | 'dark' | 'auto';
    interested_categories: ArticleCategory[] | null;
    blocked_sources: string[] | null;
    updated_at?: string;
}

const assertConfig = () => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
        throw new Error('Supabase config missing for user preferences.');
    }
};

const headers = (accessToken: string): HeadersInit => {
    assertConfig();
    return {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
    };
};

const mapRow = (row: UserPreferenceRow): PersonalizationSettings => ({
    locale: row.preferred_locale,
    theme: row.preferred_theme,
    interestedCategories: row.interested_categories ?? [],
    blockedSources: row.blocked_sources ?? [],
    updatedAt: row.updated_at,
});

export async function fetchUserPreferences(accessToken: string, userId: string): Promise<PersonalizationSettings | null> {
    const query = new URLSearchParams({
        select: 'user_id,preferred_locale,preferred_theme,interested_categories,blocked_sources,updated_at',
        user_id: `eq.${userId}`,
        limit: '1',
    });

    const res = await fetch(`${SUPABASE_URL}/rest/v1/user_preferences?${query.toString()}`, {
        method: 'GET',
        headers: headers(accessToken),
    });

    if (!res.ok) {
        return null;
    }

    const rows = (await res.json()) as UserPreferenceRow[];
    if (rows.length === 0) {
        return null;
    }

    return mapRow(rows[0]);
}

export async function upsertUserPreferences(
    accessToken: string,
    userId: string,
    preferences: PersonalizationSettings,
): Promise<PersonalizationSettings | null> {
    const payload = [{
        user_id: userId,
        preferred_locale: preferences.locale,
        preferred_theme: preferences.theme,
        interested_categories: preferences.interestedCategories,
        blocked_sources: preferences.blockedSources,
    }];

    const res = await fetch(`${SUPABASE_URL}/rest/v1/user_preferences?on_conflict=user_id`, {
        method: 'POST',
        headers: {
            ...headers(accessToken),
            Prefer: 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify(payload),
    });

    if (!res.ok) {
        return null;
    }

    const rows = (await res.json()) as UserPreferenceRow[];
    if (rows.length === 0) {
        return null;
    }

    return mapRow(rows[0]);
}

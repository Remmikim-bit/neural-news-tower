import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';

type AuthMode = 'signin' | 'signup';

export const AuthPage = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [mode, setMode] = useState<AuthMode>('signin');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const status = useAuthStore((state) => state.status);
    const error = useAuthStore((state) => state.error);
    const signIn = useAuthStore((state) => state.signIn);
    const signUp = useAuthStore((state) => state.signUp);
    const clearError = useAuthStore((state) => state.clearError);

    const from = useMemo(() => {
        const state = location.state as { from?: string } | null;
        return state?.from || '/';
    }, [location.state]);

    const isBusy = status === 'loading';

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        clearError();

        try {
            if (mode === 'signin') {
                await signIn(email.trim(), password);
            } else {
                await signUp(email.trim(), password);
            }
            navigate(from, { replace: true });
        } catch {
            // Store handles auth errors.
        }
    };

    return (
        <div className="min-h-[70vh] bg-white dark:bg-[#09090b] text-slate-900 dark:text-slate-100">
            <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <div className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <div className="px-6 py-5 border-b border-slate-300 dark:border-slate-700">
                        <p className="text-[11px] uppercase tracking-[0.25em] text-slate-500">Account</p>
                        <h1 className="text-2xl font-black mt-2">{mode === 'signin' ? 'Sign In' : 'Create Account'}</h1>
                    </div>

                    <div className="p-6">
                        <div className="grid grid-cols-2 border border-slate-300 dark:border-slate-700 mb-6">
                            <button
                                type="button"
                                onClick={() => setMode('signin')}
                                className={`px-3 py-2 text-sm font-bold ${mode === 'signin' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'}`}
                            >
                                Sign In
                            </button>
                            <button
                                type="button"
                                onClick={() => setMode('signup')}
                                className={`px-3 py-2 text-sm font-bold ${mode === 'signup' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'}`}
                            >
                                Sign Up
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <label className="block">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Email</span>
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(event) => setEmail(event.target.value)}
                                    className="mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                                    placeholder="you@example.com"
                                />
                            </label>
                            <label className="block">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Password</span>
                                <input
                                    type="password"
                                    required
                                    minLength={8}
                                    value={password}
                                    onChange={(event) => setPassword(event.target.value)}
                                    className="mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                                    placeholder="8+ characters"
                                />
                            </label>

                            {error && (
                                <div className="text-sm border border-red-300 bg-red-50 text-red-800 px-3 py-2">
                                    {error}
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={isBusy}
                                className="w-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2 text-sm font-bold disabled:opacity-60"
                            >
                                {isBusy ? 'Processing...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

import React, { useState } from 'react';
import { RamblyMark } from './RamblyMark';
import { supabase } from '../lib/supabase';

export const SignIn: React.FC = () => {
    const [email, setEmail] = useState('');
    const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setStatus('sending');
        setError(null);
        const { error } = await supabase.auth.signInWithOtp({
            email: email.trim(),
            options: { emailRedirectTo: window.location.origin },
        });
        if (error) {
            setError(error.status === 429 ? 'Too many sign-in emails right now. Try again in a few minutes.' : error.message);
            setStatus('idle');
        } else {
            setStatus('sent');
        }
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center px-6 font-sans text-ink">
            <div className="w-full max-w-sm">
                <div className="w-10 h-10 rounded-xl bg-ink flex items-center justify-center mb-8">
                    <RamblyMark size={20} />
                </div>

                {status === 'sent' ? (
                    <div role="status">
                        <h1 className="text-2xl font-semibold tracking-tight mb-2">Check your email</h1>
                        <p className="text-neutral-500">We sent a sign-in link to {email.trim()}.</p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit}>
                        <h1 className="text-2xl font-semibold tracking-tight mb-6">Sign in to Rambly</h1>
                        <label htmlFor="email" className="block text-sm font-medium text-neutral-600 mb-2">Email</label>
                        <input
                            id="email"
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border border-neutral-200 bg-white text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                        />
                        {error && <p role="alert" className="text-sm text-red-700 mt-3">{error}</p>}
                        <button
                            type="submit"
                            disabled={status === 'sending'}
                            className="mt-6 w-full px-6 py-3 bg-accent hover:bg-accent-hover disabled:opacity-60 text-white rounded-full font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                        >
                            {status === 'sending' ? 'Sending…' : 'Email me a sign-in link'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};

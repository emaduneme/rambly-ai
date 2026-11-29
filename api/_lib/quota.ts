import { createClient } from '@supabase/supabase-js';
import { jsonError } from './http';

// Calls allowed per signed-in user per day, per route.
const DAILY_LIMITS = {
    transcribe: 30,
    process: 60,
    tts: 300, // TTS takes 200 characters per call, so reading one note aloud is several calls.
} as const;

// Returns an error Response when the caller is not signed in or is over today's limit, otherwise null.
export async function checkQuota(req: Request, kind: keyof typeof DAILY_LIMITS): Promise<Response | null> {
    const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
    if (!token) return jsonError('Please sign in.', 401);

    // The user's own token goes with the call, so Supabase checks it and use_quota() counts for that user.
    const supabase = createClient(process.env.VITE_SUPABASE_URL || '', process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '', {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false },
    });
    const { data: allowed, error } = await supabase.rpc('use_quota', { p_kind: kind, p_limit: DAILY_LIMITS[kind] });

    if (error) return jsonError('Please sign in again.', 401);
    if (!allowed) return jsonError('Daily limit reached. Try again tomorrow.', 429);
    return null;
}

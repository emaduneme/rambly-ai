import OpenAI from 'openai';
import { checkQuota } from './_lib/quota';
import { hasWords, routeError } from './_lib/http';

// Groq's speech-to-text is OpenAI-compatible, so the installed openai SDK covers it.
const MODEL_NAME_AUDIO = 'whisper-large-v3-turbo';
const MAX_AUDIO_BASE64_CHARS = 8000000;
const MAX_MIME_TYPE_CHARS = 100;

// ponytail: known whole-transcript Whisper outputs for silence. A user who really says only "Thank you" gets
// "no words" too, which is fine for a notes app. Add phrases here if new ones show up in testing.
const SILENCE_HALLUCINATIONS = new Set([
    'thank you', 'thanks for watching', 'thank you for watching', 'thank you so much for watching',
    'you', 'bye', 'subtitles by the amaraorg community',
]);
const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();

export const config = {
    runtime: 'edge',
};

// Initialize on the server
const groq = new OpenAI({
    baseURL: 'https://api.groq.com/openai/v1',
    apiKey: process.env.GROQ_API_KEY || '',
});

export async function POST(req: Request) {
    try {
        const denied = await checkQuota(req, 'transcribe');
        if (denied) return denied;

        const { audioBase64, mimeType } = await req.json();

        if (!audioBase64 || !mimeType) {
            return new Response(JSON.stringify({ error: 'Missing audio data or mimeType' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' },
            });
        }
        if (typeof audioBase64 !== 'string' || typeof mimeType !== 'string') {
            return new Response(JSON.stringify({ error: 'Invalid request payload' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' },
            });
        }
        if (audioBase64.length > MAX_AUDIO_BASE64_CHARS) {
            return new Response(JSON.stringify({ error: 'Audio payload too large' }), {
                status: 413,
                headers: { 'Content-Type': 'application/json' },
            });
        }
        if (mimeType.length > MAX_MIME_TYPE_CHARS) {
            return new Response(JSON.stringify({ error: 'Invalid mimeType' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        // Groq picks the decoder from the file extension, e.g. "audio/webm;codecs=opus" -> "webm".
        const extension = mimeType.split('/')[1]?.split(';')[0] || 'webm';
        const bytes = Uint8Array.from(atob(audioBase64), (c) => c.charCodeAt(0));
        const file = new File([bytes], `recording.${extension}`, { type: mimeType });

        const response = await groq.audio.transcriptions.create({
            model: MODEL_NAME_AUDIO,
            file,
        });

        // Noise comes back as "" or " .". Digital silence comes back as "Thank you." (a Whisper hallucination).
        // Groq's no_speech_prob is always 0, so it can't catch this. Don't pass either on to cleanup.
        const transcript = (response.text || '').trim();
        if (!hasWords(transcript) || SILENCE_HALLUCINATIONS.has(normalize(transcript))) {
            return new Response(JSON.stringify({ error: "We didn't catch any words. Check your mic and try again." }), {
                status: 422,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        return new Response(JSON.stringify({ transcript }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (error: any) {
        return routeError(error, "We couldn't read that recording. Please try again.");
    }
}

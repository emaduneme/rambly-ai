import OpenAI from 'openai';
import { checkQuota } from './_lib/quota';
import { hasWords, jsonError, routeError } from './_lib/http';

// Groq's text-to-speech is OpenAI-compatible. Orpheus returns WAV only.
const MODEL_NAME_TTS = 'canopylabs/orpheus-v1-english';
const DEFAULT_VOICE = 'hannah';
const ALLOWED_VOICES = new Set(['autumn', 'diana', 'hannah', 'austin', 'daniel', 'troy']);
// ponytail: Orpheus caps one request at 200 characters. Longer notes need chunking in the caller.
const MAX_TEXT_CHARS = 200;

export const config = {
    runtime: 'edge',
};

const groq = new OpenAI({
    baseURL: 'https://api.groq.com/openai/v1',
    apiKey: process.env.GROQ_API_KEY || '',
});

export async function POST(req: Request) {
    try {
        const denied = await checkQuota(req, 'tts');
        if (denied) return denied;

        const { text, voice = DEFAULT_VOICE } = await req.json();

        if (typeof text !== 'string' || !hasWords(text)) {
            return jsonError('Missing text', 400);
        }
        if (text.length > MAX_TEXT_CHARS) {
            return jsonError(`Text must be ${MAX_TEXT_CHARS} characters or fewer`, 413);
        }
        if (typeof voice !== 'string' || !ALLOWED_VOICES.has(voice)) {
            return jsonError('Invalid voice', 400);
        }

        const speech = await groq.audio.speech.create({
            model: MODEL_NAME_TTS,
            voice,
            input: text,
            response_format: 'wav',
        });

        return new Response(speech.body, {
            status: 200,
            headers: { 'Content-Type': 'audio/wav' },
        });
    } catch (error: any) {
        return routeError(error, "That text can't be read aloud.");
    }
}

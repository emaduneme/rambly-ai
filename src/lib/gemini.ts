// The Gemini SDK is now safely isolated on the backend in the /api directory.
// This file simply provides the frontend interfaces to interact with our secure Serverless endpoints.

import { supabase } from './supabase';

// Every API route needs the signed-in user's token.
async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${data.session?.access_token ?? ''}`,
  };
}

function handleApiError(error: any): never {
  if (error?.name === 'AbortError') {
    throw error;
  }
  console.error('API Error:', error);
  // Our API routes already return a readable message (sign in, daily limit, no words heard, ...).
  throw new Error(error?.message || 'Something went wrong. Please try again.');
}

export async function transcribeAudio(audioBase64: string, mimeType: string, signal?: AbortSignal): Promise<string> {
  try {
    const response = await fetch('/api/transcribe', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ audioBase64, mimeType }),
      signal
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw { status: response.status, message: data.error || `Transcription failed (${response.status})` };
    }

    const text = await response.text();
    if (!text) {
      throw new Error('Received an empty response from transcription. Please try recording again.');
    }

    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('Received an invalid response from transcription. Please try again.');
    }

    return data.transcript || '';
  } catch (error: any) {
    handleApiError(error);
  }
}

// Removed `polishNote` as it's no longer used; unified under `processNoteStream`

import { FidelityLevel, ContextProfile } from './contexts';

// Unified streaming function that handles all fidelity levels and contexts
export async function processNoteStream(
  rawText: string,
  fidelity: FidelityLevel,
  contextProfile: ContextProfile | null,
  onChunk: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  try {
    const response = await fetch('/api/process', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ rawText, fidelity, contextProfile }),
      signal
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw { status: response.status, message: data.error || 'Failed to process note' };
    }

    if (!response.body) {
      throw new Error('ReadableStream not supported in this browser.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let fullText = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunkText = decoder.decode(value, { stream: true });
      fullText += chunkText;
      // The model often opens with a blank line, which hides the "# Title" from NoteArea.
      onChunk(fullText.trimStart());
    }

    if (!fullText.trim()) throw new Error('Cleanup came back empty.');
    return fullText.trim();
  } catch (error: any) {
    handleApiError(error);
  }
}


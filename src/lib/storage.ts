import { ContextProfile } from './contexts';
import { supabase } from './supabase';

export interface Note {
    id: string;
    content: string;
    rawContent?: string;
    createdAt: number;
    contextName?: string;
}

interface NoteRow {
    id: string;
    content: string;
    raw_transcript: string | null;
    context_name: string | null;
    created_at: string;
}

const COLUMNS = 'id, content, raw_transcript, context_name, created_at';
// Where notes lived before Supabase. Read once on sign-in, uploaded, then cleared.
const LOCAL_NOTES_KEY = 'rambly_notes_history_v1';

const toNote = (row: NoteRow): Note => ({
    id: row.id,
    content: row.content,
    rawContent: row.raw_transcript ?? undefined,
    createdAt: Date.parse(row.created_at),
    contextName: row.context_name ?? undefined,
});

export const storage = {
    getNotes: async (): Promise<Note[]> => {
        const { data, error } = await supabase
            .from('notes')
            .select(COLUMNS)
            .order('created_at', { ascending: false });
        if (error) throw error;
        return data.map(toNote);
    },

    saveNote: async (content: string, contextProfile: ContextProfile | null, rawContent?: string): Promise<Note> => {
        const { data, error } = await supabase
            .from('notes')
            .insert({
                content,
                raw_transcript: rawContent ?? null,
                context_name: contextProfile?.name || 'Default (Neutral)',
            })
            .select(COLUMNS)
            .single();
        if (error) throw error;
        return toNote(data);
    },

    deleteNote: async (id: string): Promise<void> => {
        const { error } = await supabase.from('notes').delete().eq('id', id);
        if (error) throw error;
    },

    // Moves notes saved in this browser (before accounts existed) into the signed-in account.
    // The browser lock lets only one tab (or one StrictMode run) import at a time; the next one finds nothing left.
    importLocalNotes: (): Promise<void> => navigator.locks.request('rambly-import-local-notes', async () => {
        let local: Note[];
        try {
            local = JSON.parse(localStorage.getItem(LOCAL_NOTES_KEY) || '[]');
        } catch {
            return;
        }
        // Skip the old demo notes that earlier versions seeded into every browser.
        const real = local.filter(note => !note.id.startsWith('seed-'));
        if (real.length > 0) {
            const { error } = await supabase.from('notes').insert(real.map(note => ({
                content: note.content,
                raw_transcript: note.rawContent ?? null,
                context_name: note.contextName ?? null,
                created_at: new Date(note.createdAt).toISOString(),
            })));
            if (error) throw error; // Keep the local copy so the next sign-in can retry.
        }
        localStorage.removeItem(LOCAL_NOTES_KEY);
    }),
};

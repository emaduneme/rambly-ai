import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { NoteArea } from './components/NoteArea';
import { Footer } from './components/Footer';
import { Library } from './components/Library';
import { Landing } from './components/Landing';
import { SignIn } from './components/SignIn';
import { useAudioRecorder } from './hooks/useAudioRecorder';
import { storage, Note } from './lib/storage';
import { supabase } from './lib/supabase';
import type { Session } from '@supabase/supabase-js';
import { ContextProfile, FidelityLevel } from './lib/contexts';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';

// Auto-dismiss errors after 5 seconds
const AUTO_DISMISS_MS = 5000;

export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const [hasStarted, setHasStarted] = useState(() => localStorage.getItem('rambly_has_started') === 'true');
  // undefined while Supabase restores the session, null when signed out.
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [activeContext, setActiveContext] = useState<ContextProfile | null>(null);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);

  const [content, setContent] = useState<string>('');

  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStage, setProcessingStage] = useState<'idle' | 'transcribing' | 'cleaning'>('idle');
  const [copied, setCopied] = useState(false);
  const [refreshLibraryTrigger, setRefreshLibraryTrigger] = useState(0);
  const [apiError, setApiError] = useState<string | null>(null);

  // Auto-dismiss API errors after 5 seconds
  useEffect(() => {
    if (apiError) {
      const timer = setTimeout(() => setApiError(null), AUTO_DISMISS_MS);
      return () => clearTimeout(timer);
    }
  }, [apiError]);

  const importedLocalNotesRef = useRef(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      if (event === 'SIGNED_IN' && !importedLocalNotesRef.current) {
        importedLocalNotesRef.current = true;
        // Deferred: Supabase advises against awaiting its own calls inside this callback.
        setTimeout(() => {
          storage.importLocalNotes()
            .then(() => setRefreshLibraryTrigger(prev => prev + 1))
            .catch(err => console.error('Failed to import local notes', err));
        }, 0);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const processedAudioRef = useRef<Blob | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const rawTranscriptRef = useRef<string | null>(null);

  const {
    isRecording,
    recordingTime,
    audioBlob,
    analyser,
    error,
    startRecording,
    stopRecording,
    resetRecording,
    clearError
  } = useAudioRecorder();

  // Auto-transcribe when recording stops and audioBlob is available
  const handleTranscribe = useCallback(async (blob: Blob) => {
    setApiError(null);
    setIsProcessing(true);
    setProcessingStage('transcribing');

    const currentAbortController = new AbortController();
    abortControllerRef.current = currentAbortController;

    try {
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = async () => {
        try {
          const base64data = reader.result as string;
          const base64Audio = base64data.split(',')[1];
          const mimeType = blob.type || 'audio/webm';

          // 1. Get base transcript (We treat this as the foundation)
          const { transcribeAudio, processNoteStream } = await import('./lib/gemini');
          const transcription = await transcribeAudio(base64Audio, mimeType, currentAbortController.signal);
          rawTranscriptRef.current = transcription;
          // Privacy: the audio is never stored. Drop it as soon as we have the transcript.
          resetRecording();
          processedAudioRef.current = null;

          // 2. Polish with the current context. 'standard' is the default; View Original shows the raw transcript.
          setProcessingStage('cleaning');

          let finalContent: string;
          try {
            finalContent = await processNoteStream(
              transcription,
              'standard',
              activeContext,
              (streamedText) => {
                setContent(streamedText);
              },
              currentAbortController.signal
            );
          } catch (cleanupErr: any) {
            if (cleanupErr.name === 'AbortError') throw cleanupErr;
            // The audio is already gone, so never lose the words: save the transcript as the note.
            finalContent = transcription;
            setContent(transcription);
            setApiError(`${String(cleanupErr.message).replace(/\.?$/, ".")} Your transcript was saved as is.`);
          }

          // Save to Library history once generated
          const savedNote = await storage.saveNote(finalContent, activeContext, rawTranscriptRef.current || undefined);
          setSelectedNote(savedNote);
          setRefreshLibraryTrigger(prev => prev + 1);

          setIsProcessing(false);
          setProcessingStage('idle');
          abortControllerRef.current = null;
        } catch (innerErr: any) {
          if (innerErr.name === 'AbortError') return;
          console.error('Inner processing failed', innerErr);
          setApiError(innerErr.message || 'An error occurred during processing.');
          setIsProcessing(false);
          setProcessingStage('idle');
          abortControllerRef.current = null;
        }
      };
    } catch (err: any) {
      console.error('Processing failed', err);
      setApiError(err.message || 'Failed to initialize processing.');
      setIsProcessing(false);
      setProcessingStage('idle');
      abortControllerRef.current = null;
    }
  }, [activeContext]);

  const hasAnyContent = content.length > 0;

  // Auto-process when audioBlob changes
  useEffect(() => {
    if (audioBlob && audioBlob !== processedAudioRef.current) {
      processedAudioRef.current = audioBlob;
      handleTranscribe(audioBlob);
    }
  }, [audioBlob, handleTranscribe]);

  const handleClear = () => {
    if (isProcessing) {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      setIsProcessing(false);
      setProcessingStage('idle');

      if (processingStage === 'transcribing' || processingStage === 'cleaning') {
        setContent('');
        resetRecording();
        processedAudioRef.current = null;
      }
      setApiError(null);
      return;
    }

    setContent('');
    setSelectedNote(null);
    resetRecording();
    setApiError(null);
    processedAudioRef.current = null;
    rawTranscriptRef.current = null;
  };

  const handleGoHome = () => {
    if (isProcessing) return;
    setContent('');
    setSelectedNote(null);
    resetRecording();
    setApiError(null);
    processedAudioRef.current = null;
    rawTranscriptRef.current = null;
  };

  const handleSelectNote = (note: Note) => {
    setContent(note.content);
    setSelectedNote(note);
    setProcessingStage('idle');
  };

  const handleCopy = async () => {
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleDelete = async () => {
    if (!content) return;

    // If it's a saved note, delete it from storage
    if (selectedNote?.id) {
      try {
        await storage.deleteNote(selectedNote.id);
      } catch (err: any) {
        setApiError(err.message || 'Failed to delete note.');
        return;
      }
      setRefreshLibraryTrigger(prev => prev + 1);
    }

    // Clear the current view and go home
    handleGoHome();
  };

  if (!hasStarted) {
    return (
      <Landing onStart={() => {
        localStorage.setItem('rambly_has_started', 'true');
        setHasStarted(true);
      }} />
    );
  }

  if (session === undefined) return null;
  if (!session) return <SignIn />;

  return (
    <div className="min-h-screen flex flex-col font-sans text-ink">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.4 }}
        className="flex flex-col min-h-screen relative"
      >
        <Header
          onDelete={handleDelete}
          onGoHome={handleGoHome}
          onGoLanding={() => {
            localStorage.setItem('rambly_has_started', 'false');
            setHasStarted(false);
          }}
          hasContent={hasAnyContent}
          onSignOut={() => {
            handleGoHome();
            supabase.auth.signOut();
          }}
        />

        <main className="flex-1 flex flex-col items-center justify-start w-full mt-2 sm:mt-6">

          {/* Error Toast — fixed position so always visible */}
          <AnimatePresence>
            {(error || apiError) && (
              <motion.div
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.25 }}
                className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-md bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl shadow-lg flex justify-between items-center gap-3"
                role="alert"
              >
                <p className="text-sm font-medium flex-1">{error || apiError}</p>
                <button
                  onClick={() => {
                    setApiError(null);
                    clearError();
                  }}
                  className="text-red-400 hover:text-red-600 font-medium text-xs px-2 py-1 bg-red-100/60 hover:bg-red-100 rounded-lg transition-colors shrink-0"
                >
                  Dismiss
                </button>
              </motion.div>
            )}
          </AnimatePresence>
          <NoteArea
            content={content}
            onContentChange={setContent}
            onCopy={handleCopy}
            onStartRecording={startRecording}
            onGoBack={selectedNote ? handleGoHome : undefined}
            copied={copied}
            isProcessing={isProcessing}
            processingStage={processingStage}
            noteDate={selectedNote?.createdAt}
            contextName={selectedNote?.contextName}
            rawContent={selectedNote?.rawContent || rawTranscriptRef.current || undefined}
          />

          {!hasAnyContent && !isRecording && processingStage === 'idle' && (
            <Library onSelectNote={handleSelectNote} triggerRefresh={refreshLibraryTrigger} />
          )}
        </main>

        <Footer
          isRecording={isRecording}
          recordingTime={recordingTime}
          onStartRecording={startRecording}
          onStopRecording={stopRecording}
          onClear={handleClear}
          isProcessing={isProcessing}
          analyser={analyser}
          hasContent={hasAnyContent}
          activeContext={activeContext}
          onSelectContext={setActiveContext}
        />
      </motion.div>
    </div>
  );
}

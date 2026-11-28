import { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, Square, Trash2, Pencil, Keyboard, NotebookPen, Sparkles } from 'lucide-react';
import type { DiaryEntry, FarmData } from '@/types';
import { formatDateTime } from '@/lib/format';
import { uid } from '@/lib/data';
import { ConfirmDialog, EmptyState, PageHeader } from '@/components/ui';
import { cn } from '@/lib/cn';

interface VoiceDiaryProps {
  data: FarmData;
  update: (fn: (d: FarmData) => FarmData) => void;
}

// Minimal typings for the Web Speech API (not in standard TS lib)
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognition(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as Record<string, unknown>;
  return (w['SpeechRecognition'] ?? w['webkitSpeechRecognition'] ?? null) as
    | (new () => SpeechRecognitionLike)
    | null;
}

const SOURCE_LABEL: Record<DiaryEntry['source'], { label: string; chip: string }> = {
  typed: { label: 'Typed', chip: 'bg-stone-100 text-stone-600' },
  voice: { label: 'Voice (browser)', chip: 'bg-sky-100 text-sky-700' },
  wispr: { label: 'Voice (Wispr Flow)', chip: 'bg-leaf-100 text-leaf-800' },
};

export function VoiceDiaryPage({ data, update }: VoiceDiaryProps) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DiaryEntry | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setSpeechSupported(getSpeechRecognition() !== null);
    textareaRef.current?.focus();
  }, []);

  const startListening = () => {
    const SR = getSpeechRecognition();
    if (!SR) return;
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e) => {
      let chunk = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        chunk += e.results[i][0].transcript;
      }
      setText((t) => (t ? `${t.trim()} ${chunk.trim()} ` : `${chunk.trim()} `));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setListening(false);
    textareaRef.current?.focus();
  };

  const saveEntry = (source: DiaryEntry['source']) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (editingId) {
      update((d) => ({
        ...d,
        diary: d.diary.map((e) =>
          e.id === editingId ? { ...e, text: trimmed, source } : e
        ),
      }));
      setEditingId(null);
    } else {
      update((d) => ({
        ...d,
        diary: [{ id: uid(), text: trimmed, date: new Date().toISOString(), source }, ...d.diary],
      }));
    }
    setText('');
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 2200);
    textareaRef.current?.focus();
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    update((d) => ({ ...d, diary: d.diary.filter((e) => e.id !== deleteTarget.id) }));
    if (editingId === deleteTarget.id) {
      setEditingId(null);
      setText('');
    }
    setDeleteTarget(null);
  };

  const startEdit = (entry: DiaryEntry) => {
    setEditingId(entry.id);
    setText(entry.text);
    textareaRef.current?.focus();
    textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const entries = useMemo(
    () => [...data.diary].sort((a, b) => b.date.localeCompare(a.date)),
    [data.diary]
  );

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Voice Diary"
        subtitle="Speak or type what happened on the farm today. Your words are saved on this device."
      />

      <div className="card overflow-hidden">
        <div className="border-b border-leaf-100 bg-gradient-to-r from-leaf-800 to-leaf-600 px-5 py-4 text-cream-100 sm:px-6">
          <div className="flex items-center gap-2.5">
            <NotebookPen size={18} />
            <h2 className="font-display text-lg font-semibold">
              {editingId ? 'Editing diary entry' : "Today's entry"}
            </h2>
          </div>
          <p className="mt-1 text-xs text-leaf-100/80">
            Tap the field and dictate with Wispr Flow, use the microphone for browser
            speech recognition, or simply type.
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <div className="relative">
            <textarea
              ref={textareaRef}
              className="field min-h-32 resize-y pr-12 text-base"
              placeholder="Speak or type here… e.g. “Sprayed neem oil on the chilli plants this evening, 400 rupees spent.”"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  saveEntry(editingId ? 'typed' : 'typed');
                }
              }}
              aria-label="Diary entry text"
            />
            {listening && (
              <span className="pointer-events-none absolute right-3 top-3 flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full rounded-full bg-chilli-500 opacity-60 animate-pulse-ring" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-chilli-500" />
              </span>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              onClick={listening ? stopListening : startListening}
              disabled={!speechSupported && !listening}
              title={speechSupported ? undefined : 'Browser speech recognition is not available here'}
              className={cn(
                'relative inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all duration-200',
                listening
                  ? 'bg-chilli-500 text-white hover:bg-chilli-600'
                  : 'bg-leaf-600 text-white hover:bg-leaf-700 hover:shadow-card-lift',
                (!speechSupported && !listening) && 'opacity-40 cursor-not-allowed'
              )}
            >
              {listening ? <Square size={15} /> : <Mic size={15} />}
              {listening ? 'Stop Listening' : 'Speak with Microphone'}
            </button>

            <button
              onClick={() => saveEntry(editingId ? 'typed' : 'wispr')}
              disabled={!text.trim()}
              className="btn-secondary"
              title="Saves with Wispr Flow credit when dictated via Wispr Flow"
            >
              <Sparkles size={15} />
              {editingId ? 'Update Entry' : 'Save with Wispr Flow'}
            </button>

            <button
              onClick={() => saveEntry('typed')}
              disabled={!text.trim()}
              className="btn-ghost border border-leaf-200"
            >
              <Keyboard size={15} /> {editingId ? 'Update (typed)' : 'Save (typed)'}
            </button>

            {editingId && (
              <button
                className="btn-ghost text-chilli-500"
                onClick={() => {
                  setEditingId(null);
                  setText('');
                }}
              >
                Cancel edit
              </button>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-leaf-900/55">
            {listening ? (
              <span className="font-semibold text-chilli-600">Listening… speak now</span>
            ) : speechSupported ? (
              <span>Microphone ready (English · India)</span>
            ) : (
              <span>
                Browser speech recognition is not available in this browser — use Wispr
                Flow or type instead.
              </span>
            )}
            {wordCount > 0 && <span>{wordCount} word{wordCount === 1 ? '' : 's'}</span>}
            {savedFlash && (
              <span className="font-semibold text-leaf-600">Saved to your diary</span>
            )}
          </div>
        </div>
      </div>

      <section>
        <h2 className="mb-3 font-display text-xl font-semibold text-leaf-950">
          Past Entries <span className="text-sm font-normal text-leaf-900/50">({entries.length})</span>
        </h2>
        {entries.length === 0 ? (
          <EmptyState
            icon={<NotebookPen size={22} />}
            title="Your diary is empty"
            message="Record your first note above — even one line a day builds a valuable farm history."
          />
        ) : (
          <div className="space-y-3">
            {entries.map((entry) => (
              <article key={entry.id} className="card p-4 transition hover:shadow-card-lift sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-leaf-900/55">
                      {formatDateTime(entry.date)}
                    </p>
                    <span className={cn('chip mt-1.5', SOURCE_LABEL[entry.source].chip)}>
                      <Mic size={11} />
                      {SOURCE_LABEL[entry.source].label}
                    </span>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      className="rounded-lg p-2 text-leaf-700 transition hover:bg-leaf-100"
                      onClick={() => startEdit(entry)}
                      aria-label="Edit entry"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="rounded-lg p-2 text-chilli-500 transition hover:bg-chilli-100"
                      onClick={() => setDeleteTarget(entry)}
                      aria-label="Delete entry"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-leaf-950/85">{entry.text}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this entry?"
        message="This diary entry will be permanently removed from this device."
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

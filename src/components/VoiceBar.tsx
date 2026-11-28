import { useState, useRef } from 'react';
import {
  Mic,
  Square,
  Ear,
  Loader2,
  Volume2,
  X,
  Check,
  AlertTriangle,
  ChevronDown,
  Keyboard,
} from 'lucide-react';
import type { LanguageCode } from '@/types';
import { LANGUAGES } from '@/types';
import type { VoiceState, VoiceMessage } from '@/lib/useVoiceAssistant';
import type { Dict } from '@/lib/i18n';
import { cn } from '@/lib/cn';

interface VoiceBarProps {
  state: VoiceState;
  messages: VoiceMessage[];
  lastTranscript: string;
  error: string | null;
  speechSupported: boolean;
  ttsSupported: boolean;
  language: LanguageCode;
  dict: Dict;
  onLanguageChange: (l: LanguageCode) => void;
  onMicPress: () => void;
  onConfirm: () => void;
  onDeny: () => void;
  onTypedSubmit: (text: string) => void;
  onDismissError: () => void;
}

const STATE_META: Record<VoiceState, { labelKey: 'tapToSpeak' | 'listening' | 'processing' | 'speaking' | 'confirmAdd'; color: string; ring: string }> = {
  idle: { labelKey: 'tapToSpeak', color: 'bg-leaf-600', ring: 'ring-leaf-300' },
  listening: { labelKey: 'listening', color: 'bg-chilli-500', ring: 'ring-chilli-300' },
  processing: { labelKey: 'processing', color: 'bg-sun-500', ring: 'ring-sun-300' },
  speaking: { labelKey: 'speaking', color: 'bg-sky-600', ring: 'ring-sky-300' },
  confirming: { labelKey: 'tapToSpeak', color: 'bg-leaf-600', ring: 'ring-leaf-300' },
};

export function VoiceBar(props: VoiceBarProps) {
  const {
    state,
    messages,
    lastTranscript,
    error,
    speechSupported,
    ttsSupported,
    language,
    dict,
    onLanguageChange,
    onMicPress,
    onConfirm,
    onDeny,
    onTypedSubmit,
    onDismissError,
  } = props;

  const [panelOpen, setPanelOpen] = useState(false);
  const [typedValue, setTypedValue] = useState('');
  const [showTyped, setShowTyped] = useState(false);
  const typedInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const meta = STATE_META[state];
  const isBusy = state === 'listening' || state === 'processing' || state === 'speaking';
  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');

  const pressMic = () => {
    if (state === 'listening') {
      onMicPress();
      return;
    }
    setPanelOpen(true);
    onMicPress();
  };

  return (
    <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 px-4 lg:bottom-6">
      <div className="flex flex-col items-center gap-2">
        {/* Error banner */}
        {error && (
          <div className="flex max-w-md items-start gap-2 rounded-xl border border-chilli-500/40 bg-chilli-100 px-3.5 py-2.5 text-xs text-chilli-600 shadow-card animate-fade-up">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span className="flex-1">{error}</span>
            <button onClick={onDismissError} aria-label="Dismiss" className="shrink-0 rounded p-0.5 hover:bg-chilli-500/10">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Confirmation */}
        {state === 'confirming' && (
          <div className="flex items-center gap-2 rounded-2xl border border-leaf-200 bg-white px-4 py-2.5 shadow-card-lift animate-fade-up">
            <span className="max-w-56 truncate text-sm font-semibold text-leaf-950">
              {lastAssistant?.text}
            </span>
            <button
              onClick={onConfirm}
              className="flex items-center gap-1.5 rounded-lg bg-leaf-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-leaf-700"
            >
              <Check size={13} /> {dict.yes}
            </button>
            <button
              onClick={onDeny}
              className="rounded-lg bg-chilli-100 px-3 py-1.5 text-xs font-bold text-chilli-600 transition hover:bg-red-200"
            >
              <X size={13} /> {dict.no}
            </button>
          </div>
        )}

        {/* Transcript panel */}
        {panelOpen && (
          <div className="w-[min(92vw,26rem)] rounded-2xl border border-leaf-100 bg-white shadow-card-lift animate-fade-up">
            <div className="flex items-center justify-between border-b border-leaf-100 px-4 py-2.5">
              <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-leaf-800">
                <Ear size={14} /> {dict.voiceAssistant}
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={language}
                  onChange={(e) => onLanguageChange(e.target.value as LanguageCode)}
                  className="rounded-lg border border-leaf-200 bg-cream-50 px-2 py-1 text-xs font-semibold text-leaf-900 focus:outline-none"
                  aria-label={dict.languageLabel}
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>{l.native}</option>
                  ))}
                </select>
                <button
                  onClick={() => setPanelOpen(false)}
                  className="rounded-lg p-1 text-leaf-700 hover:bg-leaf-100"
                  aria-label="Close"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            <div ref={listRef} className="max-h-52 overflow-y-auto px-4 py-3">
              {!speechSupported && (
                <p className="mb-2 rounded-lg bg-chilli-100 px-3 py-2 text-xs text-chilli-600">
                  {dict.voiceUnavailable}
                </p>
              )}
              {speechSupported && !ttsSupported && (
                <p className="mb-2 rounded-lg bg-sun-100 px-3 py-2 text-xs text-amber-900">
                  {dict.ttsUnavailable}
                </p>
              )}
              {messages.length === 0 && (
                <p className="py-4 text-center text-sm text-leaf-900/50">{dict.whatToDo}</p>
              )}
              {messages.slice(-6).map((m) => (
                <div key={m.id} className={cn('mb-2 flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                  <span
                    className={cn(
                      'max-w-[85%] rounded-2xl px-3 py-1.5 text-sm leading-snug',
                      m.role === 'user'
                        ? 'rounded-br-sm bg-leaf-600 text-white'
                        : 'rounded-bl-sm bg-cream-100 text-leaf-950'
                    )}
                  >
                    {m.text}
                  </span>
                </div>
              ))}
              {state === 'listening' && lastTranscript && (
                <div className="flex justify-end">
                  <span className="max-w-[85%] rounded-2xl rounded-br-sm bg-leaf-300/50 px-3 py-1.5 text-sm italic text-leaf-900">
                    {lastTranscript}…
                  </span>
                </div>
              )}
            </div>

            {showTyped && (
              <form
                className="flex gap-2 border-t border-leaf-100 px-4 py-2.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!typedValue.trim()) return;
                  onTypedSubmit(typedValue);
                  setTypedValue('');
                }}
              >
                <input
                  ref={typedInputRef}
                  autoFocus
                  className="field flex-1 py-1.5 text-sm"
                  placeholder={dict.whatToDo}
                  value={typedValue}
                  onChange={(e) => setTypedValue(e.target.value)}
                />
                <button type="submit" className="btn-primary px-3 py-1.5 text-xs">
                  {dict.save}
                </button>
              </form>
            )}

            <div className="flex items-center justify-between border-t border-leaf-100 px-4 py-2">
              <button
                className="flex items-center gap-1.5 text-xs font-semibold text-leaf-700 hover:text-leaf-900"
                onClick={() => setShowTyped((s) => !s)}
              >
                <Keyboard size={14} /> {showTyped ? dict.cancel : dict.typeInstead}
              </button>
              <span className="text-[11px] text-leaf-900/40">{dict.demoNote}</span>
            </div>
          </div>
        )}

        {/* Main mic pill */}
        <button
          onClick={pressMic}
          className={cn(
            'flex items-center gap-3 rounded-full py-2.5 pl-3 pr-5 text-white shadow-card-lift transition-all duration-300 hover:scale-[1.03] active:scale-95',
            meta.color
          )}
          aria-label={isBusy ? dict.tapToStop : dict.tapToSpeak}
        >
          <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
            {state === 'listening' && (
              <span className="absolute inset-0 rounded-full animate-pulse-ring bg-white/40" />
            )}
            {state === 'processing' ? (
              <Loader2 size={20} className="animate-spin" />
            ) : state === 'speaking' ? (
              <Volume2 size={20} />
            ) : state === 'listening' ? (
              <Square size={16} />
            ) : (
              <Mic size={20} />
            )}
          </span>
          <span className="text-sm font-bold">
            {state === 'listening'
              ? dict.speakNow
              : state === 'processing'
                ? dict.processing
                : state === 'speaking'
                  ? dict.speaking
                  : dict.tapToSpeak}
          </span>
          {state === 'idle' && (
            <ChevronDown
              size={16}
              className={cn(
                'transition-transform duration-200',
                panelOpen && 'rotate-180'
              )}
              onClick={(e) => {
                e.stopPropagation();
                setPanelOpen((p) => !p);
              }}
            />
          )}
        </button>
      </div>
    </div>
  );
}

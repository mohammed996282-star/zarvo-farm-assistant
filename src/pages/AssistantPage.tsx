import { useMemo, useRef, useState } from 'react';
import { Bot, Send, Info, RotateCcw } from 'lucide-react';
import type { FarmData } from '@/types';
import { formatDate, formatRupees, greeting, relativeDue, todayISO } from '@/lib/format';
import { PageHeader } from '@/components/ui';
import { cn } from '@/lib/cn';

interface AssistantProps {
  data: FarmData;
  onResetData: () => void;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

let counter = 0;
const nextId = () => `msg-${++counter}`;

const SUGGESTIONS = [
  'How much have I spent in total?',
  'What is the status of my tomato crop?',
  'What tasks are pending?',
  'Which crop costs the most?',
  'What did I record in my diary?',
];

function answerQuestion(question: string, data: FarmData): string {
  const q = question.toLowerCase();
  const { crops, expenses, reminders, activities, diary } = data;
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const namedCrop = crops.find((c) => q.includes(c.name.toLowerCase().split(' ')[0]));

  const isSpend = /(spend|spent|cost|expense|paid|money|rupees|₹)/.test(q);

  if (/(hello|hi |hey|namaste|good (morning|afternoon|evening))/.test(q) || q === 'hi') {
    return `${greeting()}! I'm your ZARVO Farm Assistant (demo mode). I can answer questions about your ${crops.length} crops, your ₹${total.toLocaleString('en-IN')} in recorded expenses, and your pending tasks. Try asking "How is my tomato doing?" or "What tasks are pending?"`;
  }

  if (/(task|reminder|pending|due|todo|to-do|work)/.test(q) && !isSpend) {
    const pending = reminders
      .filter((r) => !r.completed)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    if (pending.length === 0) return 'You have no open reminders right now. Everything on your list is done — well managed!';
    const lines = pending.slice(0, 5).map(
      (r) => `• ${r.title} — ${relativeDue(r.dueDate)} (${formatDate(r.dueDate)})`
    );
    return `You have ${pending.length} open task${pending.length === 1 ? '' : 's'}:\n${lines.join('\n')}${pending.length > 5 ? '\n…and more. Check the Reminders page for the full list.' : ''}`;
  }

  if (isSpend && /(most|highest|top|expensive crop|which crop)/.test(q)) {
    if (crops.length === 0) return 'You have no crops recorded yet, so I cannot compare crop costs.';
    const perCrop = crops.map((c) => ({
      name: c.name,
      amount: expenses.filter((e) => e.cropId === c.id).reduce((s, e) => s + e.amount, 0),
    })).sort((a, b) => b.amount - a.amount);
    const lines = perCrop.map((c) => `• ${c.name}: ${formatRupees(c.amount)}`);
    const general = expenses.filter((e) => e.cropId === null).reduce((s, e) => s + e.amount, 0);
    return `Spending by crop:\n${lines.join('\n')}${general > 0 ? `\n• General (not crop-specific): ${formatRupees(general)}` : ''}\n\nYour costliest crop is ${perCrop[0].name} at ${formatRupees(perCrop[0].amount)}.`;
  }

  if (isSpend) {
    const catMatch = ['seeds', 'fertiliser', 'fertilizer', 'pesticide', 'labour', 'labor', 'irrigation', 'equipment', 'transport', 'fuel']
      .find((c) => q.includes(c));
    if (catMatch) {
      const cat = catMatch === 'fertilizer' ? 'Fertiliser' : catMatch === 'labor' ? 'Labour' : catMatch.charAt(0).toUpperCase() + catMatch.slice(1);
      const spent = expenses.filter((e) => e.category.toLowerCase() === cat.toLowerCase())
        .reduce((s, e) => s + e.amount, 0);
      return `You have spent ${formatRupees(spent)} on ${cat} across ${expenses.filter((e) => e.category.toLowerCase() === cat.toLowerCase()).length} entrie${expenses.filter((e) => e.category.toLowerCase() === cat.toLowerCase()).length === 1 ? 'y' : 's'}.`;
    }
    if (namedCrop) {
      const spent = expenses.filter((e) => e.cropId === namedCrop.id).reduce((s, e) => s + e.amount, 0);
      return `You have recorded ${formatRupees(spent)} of expenses for your ${namedCrop.name} (${namedCrop.variety}) crop.`;
    }
    return `Your total recorded expenses are ${formatRupees(total)} across ${expenses.length} entries. The biggest categories are shown on the Expenses page. (Demo mode: I only know what is saved in this app.)`;
  }

  if (namedCrop || /(crop|growing|stage|growth|harvest|status|how is|how are)/.test(q)) {
    const crop = namedCrop ?? crops[0];
    if (!crop) return 'You have no crops recorded yet. Add one from the My Crops page and I can tell you all about it.';
    const cropActivities = activities.filter((a) => a.cropId === crop.id).length;
    const spent = expenses.filter((e) => e.cropId === crop.id).reduce((s, e) => s + e.amount, 0);
    const lastAct = activities
      .filter((a) => a.cropId === crop.id)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    const days = Math.max(0, Math.round(
      (new Date(`${todayISO()}T00:00:00`).getTime() - new Date(`${crop.plantingDate}T00:00:00`).getTime()) / 864e5
    ));
    return `${crop.name} (${crop.variety}) is at the "${crop.growthStage}" stage — planted ${days} days ago on ${formatDate(crop.plantingDate)}, covering ${crop.acreage} acre. You have logged ${cropActivities} activit${cropActivities === 1 ? 'y' : 'ies'} and ${formatRupees(spent)} in expenses for it.${lastAct ? ` The latest activity was ${lastAct.type.toLowerCase()} on ${formatDate(lastAct.date)}.` : ''}${crop.notes ? ` Your note: "${crop.notes}"` : ''}`;
  }

  if (/(diary|note|journal|wrote|record)/.test(q)) {
    if (diary.length === 0) return 'Your voice diary is empty. Dictate a note on the Voice Diary page and I will be able to recall it here.';
    const latest = [...diary].sort((a, b) => b.date.localeCompare(a.date))[0];
    return `You have ${diary.length} diary entr${diary.length === 1 ? 'y' : 'ies'}. Your latest note: "${latest.text.slice(0, 160)}${latest.text.length > 160 ? '…' : ''}"`;
  }

  if (/(acre|land|area|total)/.test(q)) {
    const totalAcre = crops.reduce((s, c) => s + c.acreage, 0);
    return `You grow ${crops.length} crop${crops.length === 1 ? '' : 's'} across ${totalAcre.toFixed(2)} acres of land.`;
  }

  return `I'm a demo assistant, so I can only answer from the data saved in this app — crops, activities, expenses, reminders and diary notes. Try asking:\n• "How is my ${crops[0]?.name ?? 'tomato'} doing?"\n• "What tasks are pending?"\n• "How much have I spent?"`;
}

export function AssistantPage({ data, onResetData }: AssistantProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: nextId(),
      role: 'assistant',
      text: `${greeting()}! I'm the ZARVO Farm Assistant running in demo mode — I read the crop, expense and task data saved in this app to answer your questions. I am not a live AI service. What would you like to know about your farm?`,
    },
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const send = (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text || thinking) return;
    const userMsg: Message = { id: nextId(), role: 'user', text };
    setMessages((m) => [...m, userMsg]);
    setInput('');
    setThinking(true);
    window.setTimeout(() => {
      const reply = answerQuestion(text, data);
      setMessages((m) => [...m, { id: nextId(), role: 'assistant', text: reply }]);
      setThinking(false);
      requestAnimationFrame(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
      });
    }, 600);
  };

  const hasRealData = useMemo(
    () => data.crops.length > 0 || data.expenses.length > 0,
    [data.crops.length, data.expenses.length]
  );

  return (
    <div className="space-y-5">
      <PageHeader title="AI Farm Assistant" subtitle="Ask about your crops, expenses and tasks in plain language." />

      <div className="flex items-start gap-2.5 rounded-xl border border-sun-500/40 bg-sun-100/70 px-4 py-3">
        <Info size={17} className="mt-0.5 shrink-0 text-sun-600" />
        <p className="text-xs leading-relaxed text-amber-900">
          <strong>Demo mode:</strong> this assistant is a built-in demo, not a live AI
          service. It answers only from the sample and saved records in this app, and
          works fully offline. No data leaves your device.
        </p>
      </div>

      <div className="card flex h-[62vh] min-h-96 flex-col overflow-hidden">
        <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {messages.map((m) => (
            <div key={m.id} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div
                className={cn(
                  'max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line animate-fade-up',
                  m.role === 'user'
                    ? 'rounded-br-md bg-leaf-600 text-white'
                    : 'rounded-bl-md bg-cream-100 text-leaf-950'
                )}
              >
                {m.role === 'assistant' && (
                  <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-leaf-600">
                    <Bot size={12} /> ZARVO Assistant · demo
                  </span>
                )}
                {m.text}
              </div>
            </div>
          ))}
          {thinking && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-md bg-cream-100 px-4 py-3">
                <span className="flex gap-1">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-leaf-500 [animation-delay:0ms]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-leaf-500 [animation-delay:150ms]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-leaf-500 [animation-delay:300ms]" />
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-leaf-100 bg-cream-50 p-3 sm:p-4">
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                className="chip border border-leaf-200 bg-white text-leaf-800 transition hover:border-leaf-400 hover:bg-leaf-50"
                onClick={() => send(s)}
                disabled={thinking}
              >
                {s}
              </button>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              className="field flex-1"
              placeholder="Ask about your farm… e.g. how much did I spend on fertiliser?"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-label="Ask the farm assistant"
            />
            <button type="submit" className="btn-primary px-4" disabled={!input.trim() || thinking} aria-label="Send question">
              <Send size={16} />
            </button>
          </form>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-leaf-100 bg-cream-50 px-4 py-3">
        <p className="text-xs text-leaf-900/60">
          {hasRealData
            ? 'The assistant reads the data currently saved in this app.'
            : 'No farm data found — add crops and expenses, or load the sample farm to try the assistant.'}
        </p>
        <button
          className="btn-ghost text-xs"
          onClick={() => {
            if (window.confirm('Load the sample Kerala farm data? This replaces everything currently saved.')) {
              onResetData();
            }
          }}
        >
          <RotateCcw size={14} /> Reset to sample farm
        </button>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ActivityType, Crop, FarmData, Income, LanguageCode } from '@/types';
import { LANGUAGES, GROWTH_STAGES, ACTIVITY_TYPES } from '@/types';
import { uid } from '@/lib/data';
import { fill, t } from '@/lib/i18n';
import { parseCommand, matchCrop } from '@/lib/voiceCommands';
import type { ParsedCommand } from '@/lib/voiceCommands';
import { formatDate, todayISO } from '@/lib/format';
import type { PageId } from '@/App';

export type VoiceState = 'idle' | 'listening' | 'processing' | 'speaking' | 'confirming' | 'asking';

export interface VoiceMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: unknown) => void) | null;
  start: () => void;
  stop: () => void;
}

function getRecognition(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as Record<string, unknown>;
  return (w['SpeechRecognition'] ?? w['webkitSpeechRecognition'] ?? null) as
    | (new () => SpeechRecognitionLike)
    | null;
}

let msgCounter = 0;
const nextId = () => `vm-${++msgCounter}`;

interface VoiceAssistantOptions {
  data: FarmData;
  update: (fn: (d: FarmData) => FarmData) => void;
  onNavigate: (p: PageId) => void;
  language: LanguageCode;
  onLanguageChange: (l: LanguageCode) => void;
}

export function useVoiceAssistant(opts: VoiceAssistantOptions) {
  const { data, update, onNavigate, language, onLanguageChange } = opts;
  const [state, setState] = useState<VoiceState>('idle');
  const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [pendingConfirmation, setPendingConfirmation] = useState<null | {
    kind: 'add_expense' | 'add_income' | 'add_crop' | 'add_activity' | 'add_reminder' | 'delete_crop' | 'delete_reminder';
    payload: Record<string, unknown>;
    summary: string;
  }>(null);
  const [askedQuestion, setAskedQuestion] = useState<null | {
    intent:
      | 'add_expense_amount'
      | 'add_income_amount'
      | 'add_crop_name'
      | 'add_crop_area'
      | 'add_activity_crop'
      | 'add_reminder_title'
      | 'add_reminder_when';
    partial: ParsedCommand;
  }>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastTranscript, setLastTranscript] = useState('');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const langRef = useRef(language);
  langRef.current = language;
  const dataRef = useRef(data);
  dataRef.current = data;
  const confirmRef = useRef(pendingConfirmation);
  confirmRef.current = pendingConfirmation;
  const askedRef = useRef(askedQuestion);
  askedRef.current = askedQuestion;
  const resumeRef = useRef<(() => void) | null>(null);

  const dict = useMemo(() => t(language), [language]);
  const dictRef = useRef(dict);
  dictRef.current = dict;

  const speechSupported = useMemo(() => getRecognition() !== null, []);
  const [ttsSupported, setTtsSupported] = useState(true);
  const autoListenRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const startListeningRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setTtsSupported('speechSynthesis' in window);
  }, []);

  const speak = useCallback((text: string) => {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = LANGUAGES.find((l) => l.code === langRef.current)?.speech ?? 'en-IN';
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    } catch {
      // speech synthesis may be blocked; text reply still shows
    }
  }, []);

  const pushAssistant = useCallback((text: string, alsoSpeak = true, after?: () => void) => {
    setMessages((m) => [...m, { id: nextId(), role: 'assistant', text }]);
    if (alsoSpeak) {
      setState('speaking');
      speak(text);
      const dur = Math.min(10000, 1200 + text.length * 55);
      resumeRef.current = after ?? null;
      window.setTimeout(() => {
        setState((s) => {
          if (s === 'speaking') {
            if (resumeRef.current) {
              const fn = resumeRef.current;
              resumeRef.current = null;
              window.setTimeout(fn, 250);
            }
            return after ? 'asking' : 'idle';
          }
          return s;
        });
      }, dur);
    } else if (after) {
      after();
    }
  }, [speak]);

  const executeCommand = useCallback(
    (cmd: ReturnType<typeof parseCommand>, rawText: string) => {
      const d = dictRef.current;
      const current = dataRef.current;

      const doConfirm = (
        kind: 'add_expense' | 'add_income' | 'add_crop' | 'add_activity' | 'add_reminder' | 'delete_crop' | 'delete_reminder',
        payload: Record<string, unknown>,
        summary: string,
        isDelete = false
      ) => {
        setPendingConfirmation({ kind, payload, summary });
        setState('confirming');
        const question = isDelete
          ? fill(d.confirmDelete, { item: summary })
          : fill(d.confirmAdd, { item: summary });
        pushAssistant(question);
      };

      const ask = (
        question: string,
        intent: 'add_expense_amount' | 'add_income_amount' | 'add_crop_name' | 'add_crop_area' | 'add_activity_crop',
        partial: ParsedCommand
      ) => {
        setAskedQuestion({ intent, partial });
        setState('asking');
        pushAssistant(question, true);
      };

      switch (cmd.intent) {
        case 'add_expense': {
          if (cmd.amount === undefined) {
            const asked = askedRef.current;
            if (asked && asked.intent === 'add_expense_amount') {
              const merged = { ...asked.partial, amount: parseAmountFromSpeech(rawText) };
              if (merged.amount === undefined) {
                pushAssistant(fill(d.confirmAdd, { item: d.amount }));
                return;
              }
              setAskedQuestion(null);
              executeCommand(merged, rawText);
              return;
            }
            ask(d.askAmount, 'add_expense_amount', cmd);
            return;
          }
          const desc = cmd.description || d.expenses;
          const cropMatch = matchCrop(rawText, current.crops);
          doConfirm(
            'add_expense',
            {
              amount: cmd.amount,
              description: cropMatch ? `${desc} (${cropMatch.name})` : desc,
              cropId: cropMatch?.id ?? null,
              category: guessCategory(rawText),
            },
            `${formatMoney(cmd.amount)} — ${desc}`
          );
          break;
        }
        case 'add_income': {
          if (cmd.amount === undefined) {
            const asked = askedRef.current;
            if (asked && asked.intent === 'add_income_amount') {
              const merged = { ...asked.partial, amount: parseAmountFromSpeech(rawText) };
              if (merged.amount === undefined) {
                pushAssistant(fill(d.confirmAdd, { item: d.amount }));
                return;
              }
              setAskedQuestion(null);
              executeCommand(merged, rawText);
              return;
            }
            ask(d.askAmount, 'add_income_amount', cmd);
            return;
          }
          const src = cmd.description || d.income;
          doConfirm(
            'add_income',
            { amount: cmd.amount, source: src, cropId: matchCrop(rawText, current.crops)?.id ?? null },
            `${formatMoney(cmd.amount)} — ${src}`
          );
          break;
        }
        case 'add_crop': {
          let name = cmd.cropName;
          let area = cmd.area;
          const asked = askedRef.current;
          if (!name && asked && asked.intent === 'add_crop_name') {
            name = extractCropName(rawText, current);
            if (!name) {
              pushAssistant(d.askCropName);
              return;
            }
            setAskedQuestion(null);
          }
          if (!name) {
            ask(d.askCropName, 'add_crop_name', cmd);
            return;
          }
          if (area === undefined && asked && asked.intent === 'add_crop_area') {
            area = parseAreaFromSpeech(rawText);
            setAskedQuestion(null);
          }
          if (area === undefined) {
            ask(d.askArea, 'add_crop_area', { ...cmd, cropName: name });
            return;
          }
          doConfirm(
            'add_crop',
            { name, area, plantingDate: todayISO() },
            `${name} — ${area} ${d.acre}`
          );
          break;
        }
        case 'add_activity': {
          const type = cmd.activityType ?? 'Other';
          let crop = current.crops.find((c) => c.id === cmd.cropId);
          const asked = askedRef.current;
          if (!crop && asked && asked.intent === 'add_activity_crop') {
            const matched = matchCrop(rawText, current.crops);
            if (matched && current.crops.some((c) => c.id === matched.id)) {
              crop = matched;
              setAskedQuestion(null);
            }
          }
          if (!crop && current.crops.length === 1) {
            crop = current.crops[0];
          }
          if (!crop) {
            if (current.crops.length === 0) {
              pushAssistant(d.noCropsYet);
              return;
            }
            const names = current.crops.map((c) => c.name).join(', ');
            ask(`${d.askWhichCrop} ${names}?`, 'add_activity_crop', cmd);
            return;
          }
          doConfirm(
            'add_activity',
            { cropId: crop.id, type, date: todayISO() },
            `${d[type.toLowerCase() as keyof typeof d] ?? type} — ${crop.name}`
          );
          break;
        }
        case 'add_reminder': {
          let title = cmd.description;
          let due = cmd.dueDate;
          const asked = askedRef.current;
          if (!title && asked && asked.intent === 'add_reminder_title') {
            title = rawText.trim();
            setAskedQuestion(null);
          }
          if (!title) {
            setAskedQuestion({ intent: 'add_reminder_title', partial: cmd });
            setState('asking');
            pushAssistant(d.askReminderWhat);
            return;
          }
          if (!due && asked && asked.intent === 'add_reminder_when') {
            due = parseDueDate(rawText);
            setAskedQuestion(null);
          }
          if (!due) {
            setAskedQuestion({ intent: 'add_reminder_when', partial: { ...cmd, description: title } });
            setState('asking');
            pushAssistant(d.askReminderWhen);
            return;
          }
          doConfirm('add_reminder', { title, dueDate: due, cropId: matchCrop(rawText, current.crops)?.id ?? null }, `${title} — ${formatDate(due)}`);
          break;
        }
        case 'delete_crop': {
          const crop = current.crops.find((c) => c.id === cmd.cropId);
          if (!crop) {
            pushAssistant(fill(d.unknownCrop, { name: cmd.cropName ?? '' }));
            return;
          }
          doConfirm('delete_crop', { cropId: crop.id }, crop.name, true);
          break;
        }
        case 'complete_reminder': {
          const pending = dataRef.current.reminders.filter((r) => !r.completed);
          if (pending.length === 0) {
            pushAssistant(d.noData);
            return;
          }
          // Complete the first overdue or nearest-due one
          pending.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
          const target = pending[0];
          update((dd) => ({
            ...dd,
            reminders: dd.reminders.map((r) =>
              r.id === target.id ? { ...r, completed: true } : r
            ),
          }));
          pushAssistant(fill(d.completedReminder, { item: target.title }));
          break;
        }
        case 'show_crop': {
          const crop = current.crops.find((c) => c.id === cmd.cropId);
          if (!crop) {
            pushAssistant(fill(d.unknownCrop, { name: cmd.cropName ?? '' }));
            return;
          }
          onNavigate('crops');
          pushAssistant(
            fill(d.cropStatus, {
              name: crop.name,
              stage: crop.growthStage,
              date: formatDate(crop.plantingDate),
              area: String(crop.acreage),
            })
          );
          break;
        }
        case 'query_spend_month': {
          const now = new Date();
          const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
          const total = current.expenses
            .filter((e) => e.date >= monthStart)
            .reduce((s, e) => s + e.amount, 0);
          pushAssistant(fill(d.monthSpend, { amount: total.toLocaleString('en-IN') }));
          break;
        }
        case 'query_earn_month': {
          const now = new Date();
          const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
          const total = current.income
            .filter((i) => i.date >= monthStart)
            .reduce((s, i) => s + i.amount, 0);
          pushAssistant(fill(d.monthIncome, { amount: total.toLocaleString('en-IN') }));
          break;
        }
        case 'query_balance': {
          const now = new Date();
          const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
          const income = current.income.filter((i) => i.date >= monthStart).reduce((s, i) => s + i.amount, 0);
          const expense = current.expenses.filter((e) => e.date >= monthStart).reduce((s, e) => s + e.amount, 0);
          pushAssistant(fill(d.balance, { amount: (income - expense).toLocaleString('en-IN') }));
          break;
        }
        case 'query_spend_total': {
          const total = current.expenses.reduce((s, e) => s + e.amount, 0);
          pushAssistant(fill(d.totalSpent, { amount: formatMoney(total) }));
          break;
        }
        case 'query_profit': {
          const totalExp = current.expenses.reduce((s, e) => s + e.amount, 0);
          const totalInc = current.income.reduce((s, i) => s + i.amount, 0);
          const profit = totalInc - totalExp;
          pushAssistant(fill(d.profitReport, { income: formatMoney(totalInc), expenses: formatMoney(totalExp), profit: formatMoney(profit) }));
          break;
        }
        case 'query_tasks_today': {
          const today = todayISO();
          const todays = current.reminders.filter((r) => !r.completed && r.dueDate <= today);
          if (todays.length === 0) {
            pushAssistant(d.noTasksToday);
            return;
          }
          const lines = todays.map((r) => `• ${r.title}`).join('\n');
          pushAssistant(`${d.tasksTodayIntro} ${todays.length}. ${lines}`);
          break;
        }
        case 'show_income': {
          onNavigate('expenses');
          const total = current.income.reduce((s, i) => s + i.amount, 0);
          pushAssistant(fill(d.incomeReport, { amount: formatMoney(total) }));
          break;
        }
        case 'show_expenses': {
          onNavigate('expenses');
          const total = current.expenses.reduce((s, e) => s + e.amount, 0);
          pushAssistant(fill(d.totalSpent, { amount: formatMoney(total) }));
          break;
        }
        case 'query_tasks': {
          const pending = dataRef.current.reminders.filter((r) => !r.completed);
          if (pending.length === 0) {
            pushAssistant(d.noData);
            return;
          }
          pending.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
          const lines = pending.slice(0, 4).map((r) => `• ${r.title} (${formatDate(r.dueDate)})`).join('\n');
          pushAssistant(`${d.open} ${pending.length}:\n${lines}`);
          break;
        }
        case 'summary': {
          const activeCrops = current.crops.filter((c) => c.growthStage !== 'Harvested').length;
          const totalExp = current.expenses.reduce((s, e) => s + e.amount, 0);
          const totalInc = current.income.reduce((s, i) => s + i.amount, 0);
          const openTasks = current.reminders.filter((r) => !r.completed).length;
          const overdue = current.reminders.filter((r) => !r.completed && r.dueDate < todayISO()).length;
          pushAssistant(
            fill(d.summaryToday, {
              crops: activeCrops,
              expenses: totalExp.toLocaleString('en-IN'),
              income: totalInc.toLocaleString('en-IN'),
              tasks: openTasks,
              overdue,
            })
          );
          break;
        }
        case 'navigate': {
          onNavigate((cmd.page ?? 'dashboard') as PageId);
          pushAssistant(fill(d.navigateTo, { page: cmd.page ?? d.dashboard }));
          break;
        }
        case 'change_language': {
          if (cmd.language) {
            onLanguageChange(cmd.language);
            const newDict = t(cmd.language);
            pushAssistant(fill(newDict.languageChanged, {
              lang: LANGUAGES.find((l) => l.code === cmd.language)?.native ?? '',
            }));
          }
          break;
        }
        case 'add_diary': {
          const text = cmd.description ?? rawText;
          update((dd) => ({
            ...dd,
            diary: [{ id: uid(), text, date: new Date().toISOString(), source: 'voice' }, ...dd.diary],
          }));
          pushAssistant(d.addedReminder ? d.completedReminder : d.completedReminder);
          break;
        }
        case 'help': {
          pushAssistant(
            `${d.whatToDo} — "${d.addExpense}", "${d.logActivity}", "${d.addReminder}", "${d.yourCrops}", "${d.totalExpenses}".`
          );
          break;
        }
        case 'cancel': {
          setPendingConfirmation(null);
          pushAssistant(d.cancelled, false);
          setState('idle');
          break;
        }
        case 'confirm': {
          if (!confirmRef.current) {
            pushAssistant(d.whatToDo);
            return;
          }
          const p = confirmRef.current;
          setPendingConfirmation(null);
          switch (p.kind) {
            case 'add_expense': {
              const { amount, description, cropId, category } = p.payload as { amount: number; description: string; cropId: string | null; category: string };
              update((dd) => ({
                ...dd,
                expenses: [{ id: uid(), amount, description, cropId, category, date: todayISO() }, ...dd.expenses],
              }));
              pushAssistant(fill(d.addedExpense, { amount: formatMoney(amount), item: description }));
              break;
            }
            case 'add_income': {
              const { amount, source, cropId } = p.payload as { amount: number; source: string; cropId: string | null };
              const entry: Income = { id: uid(), amount, source, cropId, date: todayISO() };
              update((dd) => ({ ...dd, income: [entry, ...dd.income] }));
              pushAssistant(fill(d.addedIncome, { amount: amount.toLocaleString('en-IN'), item: source }));
              break;
            }
            case 'add_crop': {
              const { name, area, plantingDate } = p.payload as { name: string; area: number; plantingDate: string };
              const crop: Crop = {
                id: uid(),
                name,
                variety: '',
                plantingDate,
                acreage: area,
                growthStage: GROWTH_STAGES[0],
                notes: '',
              };
              update((dd) => ({ ...dd, crops: [...dd.crops, crop] }));
              pushAssistant(fill(d.addedCrop, { name, area: String(area), date: formatDate(plantingDate) }));
              break;
            }
            case 'delete_crop': {
              const { cropId } = p.payload as { cropId: string };
              update((dd) => ({
                ...dd,
                crops: dd.crops.filter((c) => c.id !== cropId),
                activities: dd.activities.filter((a) => a.cropId !== cropId),
                expenses: dd.expenses.map((e) => (e.cropId === cropId ? { ...e, cropId: null } : e)),
                income: dd.income.map((i) => (i.cropId === cropId ? { ...i, cropId: null } : i)),
                reminders: dd.reminders.map((r) => (r.cropId === cropId ? { ...r, cropId: null } : r)),
              }));
              pushAssistant(fill(d.deletedItem, { item: d.crops }));
              break;
            }
            case 'delete_reminder': {
              const { reminderId } = p.payload as { reminderId: string };
              const rem = dataRef.current.reminders.find((r) => r.id === reminderId);
              update((dd) => ({ ...dd, reminders: dd.reminders.filter((r) => r.id !== reminderId) }));
              pushAssistant(fill(d.deletedItem, { item: rem?.title ?? '' }));
              break;
            }
            case 'add_activity': {
              const { cropId, type } = p.payload as { cropId: string; type: ActivityType };
              const crop = dataRef.current.crops.find((c) => c.id === cropId);
              update((dd) => ({
                ...dd,
                activities: [
                  ...dd.activities,
                  { id: uid(), cropId, type, date: todayISO(), notes: 'Added by voice command' },
                ],
              }));
              pushAssistant(fill(d.addedActivity, {
                activity: type,
                crop: crop?.name ?? '',
                date: formatDate(todayISO()),
              }));
              break;
            }
            case 'add_reminder': {
              const { title, dueDate, cropId } = p.payload as { title: string; dueDate: string; cropId: string | null };
              update((dd) => ({
                ...dd,
                reminders: [...dd.reminders, { id: uid(), title, dueDate, completed: false, cropId }],
              }));
              pushAssistant(fill(d.addedReminder, { item: title, date: formatDate(dueDate) }));
              break;
            }
          }
          break;
        }
        case 'deny': {
          setPendingConfirmation(null);
          pushAssistant(d.cancelled, false);
          setState('idle');
          break;
        }
        default: {
          pushAssistant(d.notUnderstood);
        }
      }
    },
    [dict, onNavigate, pushAssistant, update]
  );

  const handleTranscript = useCallback(
    (transcript: string) => {
      if (!transcript) return;
      setMessages((m) => [...m, { id: nextId(), role: 'user', text: transcript }]);
      setState('processing');

      // If we asked a question, try to answer it directly first
      const asked = askedRef.current;
      if (asked) {
        const cancelled = /(cancel|never ?mind|forget it|रद्द|ரத்து|റദ്ദാക്കുക|ರದ್ದು)/i.test(transcript);
        if (cancelled) {
          setAskedQuestion(null);
          setPendingConfirmation(null);
          executeCommand({ intent: 'cancel' }, transcript);
          return;
        }
        // For amount questions only treat pure numbers/amounts as answers
        if (asked.intent === 'add_expense_amount' || asked.intent === 'add_income_amount') {
          const amt = parseAmountFromSpeech(transcript);
          if (amt !== undefined) {
            setAskedQuestion(null);
            executeCommand({ ...asked.partial, amount: amt }, transcript);
            return;
          }
          // fall through: not an amount, re-ask
          setState('asking');
          pushAssistant(dictRef.current.askAmount, true);
          return;
        }
        // For yes/no-style or name questions, merge answer into partial command
        const merged: ParsedCommand = { ...asked.partial };
        setAskedQuestion(null);
        executeCommand(merged, transcript);
        return;
      }

      const cmd = parseCommand(transcript, dataRef.current);
      window.setTimeout(() => executeCommand(cmd, transcript), 400);
    },
    [executeCommand, pushAssistant]
  );

  const startListening = useCallback(() => {
    const SR = getRecognition();
    if (!SR) {
      setError(dictRef.current.voiceUnavailable);
      return;
    }
    setError(null);
    setLastTranscript('');
    const rec = new SR();
    rec.lang = LANGUAGES.find((l) => l.code === langRef.current)?.speech ?? 'en-IN';
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (e) => {
      let transcript = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        transcript += e.results[i][0].transcript;
      }
      setLastTranscript(transcript.trim());
      handleTranscript(transcript.trim());
    };
    rec.onend = () => {
      // Continuity is handled by the state effect: when we return to
      // idle/asking/confirming and auto-listen is on, listening restarts.
      setState((s) => (s === 'listening' ? 'idle' : s));
    };
    rec.onerror = (ev) => {
      const code = (ev as { error?: string })?.error;
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        autoListenRef.current = false;
        setError(dictRef.current.micDenied);
        setState('idle');
      } else if (code === 'no-speech') {
        // ignore, loop continues via onend
      } else {
        setError(dictRef.current.voiceUnavailable);
      }
    };
    recognitionRef.current = rec;
    autoListenRef.current = true;
    setState('listening');
    try {
      rec.start();
    } catch {
      setState('idle');
    }
  }, [handleTranscript]);

  // Continuous listening: whenever the assistant is ready for input
  // (idle, waiting for an answer, or waiting for confirmation) and
  // auto-listen is enabled, restart recognition automatically.
  useEffect(() => {
    if (!autoListenRef.current || !speechSupported) return;
    if (state !== 'idle' && state !== 'asking' && state !== 'confirming') return;
    const timer = window.setTimeout(() => {
      if (autoListenRef.current) startListeningRef.current?.();
    }, 500);
    return () => window.clearTimeout(timer);
  }, [state, speechSupported]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  const stopListening = useCallback(() => {
    autoListenRef.current = false;
    if (restartTimerRef.current) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    recognitionRef.current?.stop();
    setState((s) => (s === 'listening' ? 'idle' : s));
  }, []);

  const confirmYes = useCallback(() => {
    executeCommand({ intent: 'confirm' }, '');
  }, [executeCommand]);

  const confirmNo = useCallback(() => {
    executeCommand({ intent: 'deny' }, '');
  }, [executeCommand]);

  const submitTyped = useCallback(
    (text: string) => {
      handleTranscript(text.trim());
    },
    [handleTranscript]
  );

  return {
    state,
    messages,
    lastTranscript,
    error,
    speechSupported,
    ttsSupported,
    pendingConfirmation,
    askedQuestion,
    startListening,
    stopListening,
    confirmYes,
    confirmNo,
    submitTyped,
    clearError: () => setError(null),
  };
}

function formatMoney(n: number): string {
  return n.toLocaleString('en-IN');
}

function parseAmountFromSpeech(text: string): number | undefined {
  const m = text.replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  if (m) return Math.round(parseFloat(m[0]));
  return undefined;
}

function parseAreaFromSpeech(text: string): number | undefined {
  const m = text.match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : undefined;
}

function parseDueDate(text: string): string {
  const lower = text.toLowerCase();
  if (/(tomorrow|नाळे|नाळ|कल|നാളെ|நாளை|ನಾಳೆ)/.test(lower)) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  }
  if (/(day after|நாளை மறுநாள)/.test(lower)) {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  }
  return todayISO();
}

function guessCategory(text: string): string {
  const lower = text.toLowerCase();
  if (/(fertil|khaad|uram|गोबर|खाद|உரம்|ಗೊಬ್ಬರ|വള)/.test(lower)) return 'Fertiliser';
  if (/(pesticide|spray|neem|மருந்து|ಕೀಟನಾಶಕ|कीटकनाशक|കീടനാശിനി)/.test(lower)) return 'Pesticide';
  if (/(seed|விதை|बीज|വിത്ത്|ಬೀಜ)/.test(lower)) return 'Seeds & Saplings';
  if (/(labour|worker|கூலி|मजदूर|കൂലി|ಕೂಲಿ)/.test(lower)) return 'Labour';
  if (/(fuel|diesel|petrol|எரிபொருள்|ഇന്ധന)/.test(lower)) return 'Fuel';
  if (/(transport|வண்டி|വാഹന| vehicle)/.test(lower)) return 'Transport';
  if (/(water|irrigat|நீர்|ನೀರು|पानी|വെള്ളം)/.test(lower)) return 'Irrigation';
  return 'Other';
}

function extractCropName(text: string, data: FarmData): string | undefined {
  const known = matchCrop(text, data.crops);
  if (known) return known.name;
  const m = text
    .trim()
    .match(/[a-zA-Z\u0900-\u097F\u0B80-\u0BFF\u0C80-\u0CFF\u0D00-\u0D7F]+(?:\s+[a-zA-Z\u0900-\u097F\u0B80-\u0BFF\u0C80-\u0CFF\u0D00-\u0D7F]+)*/);
  if (!m) return undefined;
  const cleaned = m[0]
    .replace(/^(add|plant|new|grow|crop|seed|name|it|is|called)\s+/i, '')
    .trim();
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : undefined;
}

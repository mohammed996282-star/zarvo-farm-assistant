import { useCallback, useEffect, useState } from 'react';
import { Shell } from '@/components/Shell';
import { VoiceBar } from '@/components/VoiceBar';
import { Dashboard } from '@/pages/Dashboard';
import { CropsPage } from '@/pages/CropsPage';
import { VoiceDiaryPage } from '@/pages/VoiceDiaryPage';
import { ExpensesPage } from '@/pages/ExpensesPage';
import { RemindersPage } from '@/pages/RemindersPage';
import { AssistantPage } from '@/pages/AssistantPage';
import { useFarmData } from '@/lib/data';
import { useVoiceAssistant } from '@/lib/useVoiceAssistant';
import { t } from '@/lib/i18n';
import { LANGUAGES, type LanguageCode } from '@/types';

export type PageId =
  | 'dashboard'
  | 'crops'
  | 'diary'
  | 'expenses'
  | 'reminders'
  | 'assistant';

const LANG_KEY = 'zarvo-language';

export default function App() {
  const [page, setPage] = useState<PageId>('dashboard');
  const [language, setLanguage] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return LANGUAGES.some((l) => l.code === saved) ? (saved as LanguageCode) : 'en';
  });

  useEffect(() => {
    localStorage.setItem(LANG_KEY, language);
  }, [language]);

  const { data, setData, resetToSample } = useFarmData();

  const update = useCallback(
    (fn: (d: typeof data) => typeof data) => setData(fn),
    [setData]
  );

  const toggleReminder = useCallback((id: string) => {
    setData((d) => ({
      ...d,
      reminders: d.reminders.map((r) =>
        r.id === id ? { ...r, completed: !r.completed } : r
      ),
    }));
  }, [setData]);

  const voice = useVoiceAssistant({
    data,
    update,
    onNavigate: setPage,
    language,
    onLanguageChange: setLanguage,
  });

  const dict = t(language);

  return (
    <>
      <Shell
        page={page}
        onNavigate={setPage}
        dict={dict}
        language={language}
        onLanguageChange={setLanguage}
      >
        {page === 'dashboard' && (
          <Dashboard data={data} onNavigate={setPage} onToggleReminder={toggleReminder} />
        )}
        {page === 'crops' && <CropsPage data={data} update={update} />}
        {page === 'diary' && <VoiceDiaryPage data={data} update={update} />}
        {page === 'expenses' && <ExpensesPage data={data} update={update} />}
        {page === 'reminders' && <RemindersPage data={data} update={update} />}
        {page === 'assistant' && <AssistantPage data={data} onResetData={resetToSample} />}
      </Shell>

      <VoiceBar
        state={voice.state}
        messages={voice.messages}
        lastTranscript={voice.lastTranscript}
        error={voice.error}
        speechSupported={voice.speechSupported}
        ttsSupported={voice.ttsSupported}
        language={language}
        dict={dict}
        onLanguageChange={setLanguage}
        onMicPress={voice.state === 'listening' ? voice.stopListening : voice.startListening}
        onConfirm={voice.confirmYes}
        onDeny={voice.confirmNo}
        onTypedSubmit={voice.submitTyped}
        onDismissError={voice.clearError}
      />
    </>
  );
}

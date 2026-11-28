import { useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  Sprout,
  Mic,
  IndianRupee,
  BellRing,
  Bot,
  Menu,
  X,
  Languages,
} from 'lucide-react';
import type { PageId } from '@/App';
import type { LanguageCode } from '@/types';
import { LANGUAGES } from '@/types';
import type { Dict } from '@/lib/i18n';
import { cn } from '@/lib/cn';

const NAV_KEYS: { id: PageId; labelKey: keyof Dict; icon: typeof Mic }[] = [
  { id: 'dashboard', labelKey: 'dashboard', icon: LayoutDashboard },
  { id: 'crops', labelKey: 'crops', icon: Sprout },
  { id: 'diary', labelKey: 'diary', icon: Mic },
  { id: 'expenses', labelKey: 'expenses', icon: IndianRupee },
  { id: 'reminders', labelKey: 'reminders', icon: BellRing },
  { id: 'assistant', labelKey: 'assistant', icon: Bot },
];

interface ShellProps {
  page: PageId;
  onNavigate: (p: PageId) => void;
  dict: Dict;
  language: LanguageCode;
  onLanguageChange: (l: LanguageCode) => void;
  children: ReactNode;
}

export function Shell({ page, onNavigate, dict, language, onLanguageChange, children }: ShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const nav = (
    <nav className="flex flex-col gap-1" aria-label="Main navigation">
      {NAV_KEYS.map(({ id, labelKey, icon: Icon }) => {
        const active = page === id;
        return (
          <button
            key={id}
            onClick={() => {
              onNavigate(id);
              setMobileOpen(false);
            }}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-200',
              active
                ? 'bg-leaf-600 text-white shadow-card'
                : 'text-leaf-900/70 hover:bg-leaf-100 hover:text-leaf-900'
            )}
          >
            <Icon
              size={18}
              className={cn(
                'transition-transform duration-200 group-hover:scale-110',
                active ? 'text-white' : 'text-leaf-600'
              )}
            />
            {dict[labelKey] as string}
          </button>
        );
      })}
    </nav>
  );

  const brand = (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-leaf-600 text-cream-100 shadow-card">
        <Sprout size={20} strokeWidth={2.4} />
      </div>
      <div className="leading-tight">
        <p className="font-display text-lg font-bold tracking-wide text-leaf-950">ZARVO</p>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-leaf-600">
          {dict.tagline}
        </p>
      </div>
    </div>
  );

  const langPicker = (
    <div className="flex items-center gap-1.5">
      <Languages size={15} className="text-leaf-600" aria-hidden />
      <select
        value={language}
        onChange={(e) => onLanguageChange(e.target.value as LanguageCode)}
        className="rounded-lg border border-leaf-200 bg-cream-50 px-2 py-1.5 text-xs font-semibold text-leaf-900 focus:outline-none focus:ring-2 focus:ring-leaf-500/30"
        aria-label={dict.languageLabel}
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>{l.native}</option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream-100 pb-28 lg:pb-10">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col justify-between border-r border-leaf-100 bg-cream-50 px-4 py-6 lg:flex">
        <div>
          <div className="px-2">{brand}</div>
          <div className="mt-8">{nav}</div>
        </div>
        <div className="space-y-3 px-2">
          {langPicker}
          <p className="px-1 text-[11px] leading-relaxed text-leaf-900/40">
            {dict.demoNote}
          </p>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-leaf-100 bg-cream-50/95 px-4 py-3 backdrop-blur lg:hidden">
        {brand}
        <div className="flex items-center gap-2">
          {langPicker}
          <button
            className="btn-ghost px-2.5"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <div
            className="absolute inset-0 bg-leaf-950/30 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-x-0 top-14 rounded-b-2xl border-b border-leaf-100 bg-cream-50 px-4 pb-5 pt-3 shadow-card-lift animate-fade-up">
            {nav}
          </div>
        </div>
      )}

      <main className="px-4 py-6 sm:px-6 lg:ml-64 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}

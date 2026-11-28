import { IndianRupee, ListChecks, Sprout, Wheat, ArrowRight, Plus } from 'lucide-react';
import type { PageId } from '@/App';
import type { FarmData } from '@/types';
import { GROWTH_STAGES } from '@/types';
import {
  ACTIVITY_STYLE,
  STAGE_BAR_COLOR,
  formatDate,
  formatRupees,
  greeting,
  lifecyclePercent,
  relativeDue,
  stageIndex,
  todayISO,
} from '@/lib/format';
import { PageHeader, EmptyState } from '@/components/ui';
import { cn } from '@/lib/cn';

interface DashboardProps {
  data: FarmData;
  onNavigate: (p: PageId) => void;
  onToggleReminder: (id: string) => void;
}

export function Dashboard({ data, onNavigate, onToggleReminder }: DashboardProps) {
  const { crops, activities, expenses, reminders } = data;

  const activeCrops = crops.filter((c) => c.growthStage !== 'Harvested');
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const pending = reminders
    .filter((r) => !r.completed)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const nextHarvest = crops.find((c) => c.growthStage === 'Ready to Harvest');

  const recentActivities = [...activities]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const cropName = (id: string | null) =>
    crops.find((c) => c.id === id)?.name ?? 'General';

  const stats = [
    {
      label: 'Active Crops',
      value: String(activeCrops.length),
      icon: Sprout,
      tint: 'bg-leaf-100 text-leaf-600',
      page: 'crops' as PageId,
    },
    {
      label: 'Total Expenses',
      value: formatRupees(totalExpenses),
      icon: IndianRupee,
      tint: 'bg-sun-100 text-sun-600',
      page: 'expenses' as PageId,
    },
    {
      label: 'Upcoming Tasks',
      value: String(pending.length),
      icon: ListChecks,
      tint: 'bg-sky-100 text-sky-700',
      page: 'reminders' as PageId,
    },
    {
      label: 'Next Harvest',
      value: nextHarvest ? nextHarvest.name : '—',
      icon: Wheat,
      tint: 'bg-chilli-100 text-chilli-600',
      page: 'crops' as PageId,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-br from-leaf-800 to-leaf-600 px-6 py-7 text-cream-100 shadow-card sm:px-8 sm:py-9">
        <p className="text-sm font-medium text-leaf-100/80">{greeting()}, Farmer!</p>
        <h1 className="mt-1 font-display text-2xl font-semibold sm:text-3xl">
          Your farm is looking alive today.
        </h1>
        <p className="mt-2 max-w-lg text-sm text-leaf-100/80">
          Track crops, log work with your voice, and stay ahead of every task —
          all in one place.
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <button className="btn bg-white text-leaf-800 hover:bg-cream-100" onClick={() => onNavigate('diary')}>
            Open Voice Diary <ArrowRight size={15} />
          </button>
          <button
            className="btn bg-leaf-950/25 text-cream-100 hover:bg-leaf-950/35"
            onClick={() => onNavigate('crops')}
          >
            View My Crops
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, tint, page }) => (
          <button
            key={label}
            onClick={() => onNavigate(page)}
            className="card group flex items-center gap-3.5 p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-lift sm:p-5"
          >
            <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', tint)}>
              <Icon size={20} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xl font-bold text-leaf-950 sm:text-2xl">{value}</span>
              <span className="block text-xs font-semibold uppercase tracking-wide text-leaf-900/50">
                {label}
              </span>
            </span>
          </button>
        ))}
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-leaf-950">Your Crops</h2>
          <button className="btn-ghost text-sm" onClick={() => onNavigate('crops')}>
            View all <ArrowRight size={15} />
          </button>
        </div>
        {crops.length === 0 ? (
          <EmptyState
            icon={<Sprout size={22} />}
            title="No crops yet"
            message="Add your first crop to start tracking its lifecycle."
            action={
              <button className="btn-primary" onClick={() => onNavigate('crops')}>
                <Plus size={16} /> Add a crop
              </button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {crops.map((crop) => {
              const pct = lifecyclePercent(crop.growthStage);
              const days = Math.max(
                0,
                Math.round(
                  (new Date(`${todayISO()}T00:00:00`).getTime() -
                    new Date(`${crop.plantingDate}T00:00:00`).getTime()) /
                    864e5
                )
              );
              return (
                <button
                  key={crop.id}
                  onClick={() => onNavigate('crops')}
                  className="card p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-lift"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-semibold text-leaf-950">{crop.name}</h3>
                      <p className="text-xs text-leaf-900/50">{crop.variety}</p>
                    </div>
                    <span className="chip bg-leaf-100 text-leaf-800">{crop.acreage} acre</span>
                  </div>
                  <p className="mt-3 text-xs text-leaf-900/50">Planted {formatDate(crop.plantingDate)} · {days} days ago</p>
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-leaf-800">{crop.growthStage}</span>
                      <span className="text-leaf-900/50">{pct}%</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-leaf-100">
                      <div
                        className={cn('h-full rounded-full transition-all duration-500', STAGE_BAR_COLOR[crop.growthStage])}
                        style={{ width: `${Math.max(pct, 6)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-leaf-900/40">
                      Stage {stageIndex(crop.growthStage) + 1} of {GROWTH_STAGES.length}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-leaf-950">Recent Activities</h2>
            <button className="btn-ghost text-sm" onClick={() => onNavigate('crops')}>
              View all <ArrowRight size={15} />
            </button>
          </div>
          {recentActivities.length === 0 ? (
            <p className="py-6 text-center text-sm text-leaf-900/50">
              No activities recorded yet. Add one from My Crops.
            </p>
          ) : (
            <ul className="divide-y divide-leaf-100">
              {recentActivities.map((a) => {
                const style = ACTIVITY_STYLE[a.type];
                return (
                  <li key={a.id} className="flex items-start gap-3 py-2.5">
                    <span className={cn('chip mt-0.5 shrink-0', style.label)}>
                      {style.icon} {a.type}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-leaf-950">
                        {cropName(a.cropId)} · {formatDate(a.date)}
                      </p>
                      {a.notes && (
                        <p className="truncate text-xs text-leaf-900/55">{a.notes}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-leaf-950">Upcoming Reminders</h2>
            <button className="btn-ghost text-sm" onClick={() => onNavigate('reminders')}>
              View all <ArrowRight size={15} />
            </button>
          </div>
          {pending.length === 0 ? (
            <p className="py-6 text-center text-sm text-leaf-900/50">
              Nothing pending. Your schedule is clear.
            </p>
          ) : (
            <ul className="divide-y divide-leaf-100">
              {pending.slice(0, 5).map((r) => (
                <li key={r.id} className="flex items-start gap-3 py-2.5">
                  <button
                    onClick={() => onToggleReminder(r.id)}
                    aria-label={`Mark "${r.title}" complete`}
                    className="mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 border-leaf-300 transition hover:border-leaf-600 hover:bg-leaf-100"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-leaf-950">{r.title}</p>
                    <p className="text-xs text-leaf-900/55">
                      {cropName(r.cropId)} · {formatDate(r.dueDate)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'chip shrink-0',
                      r.dueDate < todayISO() ? 'bg-chilli-100 text-chilli-600' : 'bg-sun-100 text-amber-900'
                    )}
                  >
                    {relativeDue(r.dueDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

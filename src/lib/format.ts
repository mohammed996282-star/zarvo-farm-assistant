import { GROWTH_STAGES, type GrowthStage } from '@/types';

export function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatRupees(n: number): string {
  return `₹${n.toLocaleString('en-IN')}`;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function daysBetween(fromISO: string, toISO: string): number {
  const a = new Date(`${fromISO}T00:00:00`).getTime();
  const b = new Date(`${toISO}T00:00:00`).getTime();
  return Math.round((b - a) / 864e5);
}

export function stageIndex(stage: GrowthStage): number {
  return GROWTH_STAGES.indexOf(stage);
}

export function lifecyclePercent(stage: GrowthStage): number {
  const i = stageIndex(stage);
  if (i < 0) return 0;
  // "Harvested" is the final stage; others show progress through the cycle
  return Math.round((i / (GROWTH_STAGES.length - 1)) * 100);
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function relativeDue(dueISO: string): string {
  const diff = daysBetween(todayISO(), dueISO);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff < 0) return `${Math.abs(diff)} days overdue`;
  return `In ${diff} days`;
}

export const ACTIVITY_STYLE: Record<string, { icon: string; label: string }> = {
  Watering: { icon: '💧', label: 'bg-sky-100 text-sky-800' },
  Fertilising: { icon: '🌱', label: 'bg-leaf-100 text-leaf-800' },
  Pesticide: { icon: '🛡️', label: 'bg-amber-100 text-amber-800' },
  Weeding: { icon: '🌿', label: 'bg-emerald-100 text-emerald-800' },
  Harvesting: { icon: '🌾', label: 'bg-sun-100 text-amber-900' },
  Other: { icon: '📝', label: 'bg-stone-100 text-stone-700' },
};

export const STAGE_BAR_COLOR: Record<GrowthStage, string> = {
  'Sown / Planted': 'bg-stone-400',
  Germination: 'bg-lime-500',
  Vegetative: 'bg-leaf-400',
  Flowering: 'bg-sun-500',
  Fruiting: 'bg-orange-500',
  'Ready to Harvest': 'bg-chilli-500',
  Harvested: 'bg-leaf-700',
};

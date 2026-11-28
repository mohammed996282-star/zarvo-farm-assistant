import { useState } from 'react';
import { Plus, Pencil, Trash2, BellRing, CheckCircle2, Circle, Clock } from 'lucide-react';
import type { FarmData, Reminder } from '@/types';
import { formatDate, relativeDue, todayISO } from '@/lib/format';
import { uid } from '@/lib/data';
import { ConfirmDialog, EmptyState, Modal, PageHeader } from '@/components/ui';
import { cn } from '@/lib/cn';

interface RemindersPageProps {
  data: FarmData;
  update: (fn: (d: FarmData) => FarmData) => void;
}

type DialogState =
  | { kind: 'new' }
  | { kind: 'edit'; reminder: Reminder }
  | { kind: 'delete'; reminder: Reminder }
  | null;

const emptyReminder: Omit<Reminder, 'id'> = {
  title: '',
  cropId: null,
  dueDate: todayISO(),
  completed: false,
};

export function RemindersPage({ data, update }: RemindersPageProps) {
  const [dialog, setDialog] = useState<DialogState>(null);
  const [form, setForm] = useState(emptyReminder);
  const [showCompleted, setShowCompleted] = useState(true);

  const cropName = (id: string | null) =>
    id ? data.crops.find((c) => c.id === id)?.name ?? 'General' : 'General';

  const sorted = [...data.reminders].sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || Number(a.completed) - Number(b.completed)
  );
  const pending = sorted.filter((r) => !r.completed);
  const completed = sorted.filter((r) => r.completed);
  const overdueCount = pending.filter((r) => r.dueDate < todayISO()).length;

  const toggle = (id: string) => {
    update((d) => ({
      ...d,
      reminders: d.reminders.map((r) =>
        r.id === id ? { ...r, completed: !r.completed } : r
      ),
    }));
  };

  const save = () => {
    if (!form.title.trim()) return;
    const saved = { ...form, title: form.title.trim() } as Reminder;
    if (dialog?.kind === 'edit') {
      update((d) => ({
        ...d,
        reminders: d.reminders.map((r) => (r.id === saved.id ? saved : r)),
      }));
    } else {
      update((d) => ({ ...d, reminders: [...d.reminders, { ...saved, id: uid() }] }));
    }
    setDialog(null);
  };

  const confirmDelete = () => {
    if (dialog?.kind !== 'delete') return;
    const id = dialog.reminder.id;
    update((d) => ({ ...d, reminders: d.reminders.filter((r) => r.id !== id) }));
    setDialog(null);
  };

  const openNew = () => {
    setForm({ ...emptyReminder, cropId: data.crops[0]?.id ?? null });
    setDialog({ kind: 'new' });
  };

  const openEdit = (reminder: Reminder) => {
    setForm({ ...reminder });
    setDialog({ kind: 'edit', reminder });
  };

  const row = (r: Reminder) => (
    <li
      key={r.id}
      className={cn(
        'group flex items-start gap-3 rounded-xl border border-leaf-100 bg-white p-3.5 transition hover:shadow-card',
        r.completed && 'opacity-60'
      )}
    >
      <button
        onClick={() => toggle(r.id)}
        aria-label={r.completed ? `Reopen "${r.title}"` : `Mark "${r.title}" complete`}
        className="mt-0.5 shrink-0 text-leaf-600 transition hover:scale-110"
      >
        {r.completed ? (
          <CheckCircle2 size={22} className="text-leaf-600" />
        ) : (
          <Circle size={22} className="text-leaf-300 hover:text-leaf-600" />
        )}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm font-semibold text-leaf-950', r.completed && 'line-through')}>
          {r.title}
        </p>
        <p className="mt-0.5 text-xs text-leaf-900/55">
          {cropName(r.cropId)} · due {formatDate(r.dueDate)}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {!r.completed && (
          <span
            className={cn(
              'chip',
              r.dueDate < todayISO()
                ? 'bg-chilli-100 text-chilli-600'
                : r.dueDate === todayISO()
                  ? 'bg-sun-100 text-amber-900'
                  : 'bg-leaf-100 text-leaf-800'
            )}
          >
            <Clock size={11} />
            {relativeDue(r.dueDate)}
          </span>
        )}
        <button
          className="rounded-md p-1.5 text-leaf-700 transition hover:bg-leaf-100"
          onClick={() => openEdit(r)}
          aria-label="Edit reminder"
        >
          <Pencil size={14} />
        </button>
        <button
          className="rounded-md p-1.5 text-chilli-500 transition hover:bg-chilli-100"
          onClick={() => setDialog({ kind: 'delete', reminder: r })}
          aria-label="Delete reminder"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </li>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reminders"
        subtitle={
          overdueCount > 0
            ? `${pending.length} open · ${overdueCount} overdue — clear the overdue ones first.`
            : `${pending.length} open task${pending.length === 1 ? '' : 's'}`
        }
        action={
          <button className="btn-primary" onClick={openNew}>
            <Plus size={16} /> Add Reminder
          </button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-2.5">
          <h2 className="font-display text-lg font-semibold text-leaf-950">Open</h2>
          {pending.length === 0 ? (
            <EmptyState
              icon={<BellRing size={22} />}
              title="All caught up"
              message="No open reminders. Add one so an important task is never missed."
              action={
                <button className="btn-primary" onClick={openNew}>
                  <Plus size={16} /> Add reminder
                </button>
              }
            />
          ) : (
            pending.map(row)
          )}
        </section>

        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-leaf-950">
              Completed <span className="text-sm font-normal text-leaf-900/50">({completed.length})</span>
            </h2>
            {completed.length > 0 && (
              <button className="btn-ghost text-xs" onClick={() => setShowCompleted((s) => !s)}>
                {showCompleted ? 'Hide' : 'Show'}
              </button>
            )}
          </div>
          {completed.length === 0 ? (
            <p className="rounded-xl border border-dashed border-leaf-200 bg-cream-50 px-4 py-6 text-center text-sm text-leaf-900/50">
              Completed tasks will appear here. Tick a task to mark it done.
            </p>
          ) : (
            showCompleted && completed.map(row)
          )}
        </section>
      </div>

      <Modal
        open={dialog?.kind === 'new' || dialog?.kind === 'edit'}
        title={dialog?.kind === 'edit' ? 'Edit Reminder' : 'Add Reminder'}
        onClose={() => setDialog(null)}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div>
            <label className="field-label" htmlFor="rem-title">What needs doing?</label>
            <input
              id="rem-title"
              className="field"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Spray Bordeaux mixture on banana"
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="rem-crop">Crop (optional)</label>
              <select
                id="rem-crop"
                className="field"
                value={form.cropId ?? ''}
                onChange={(e) => setForm({ ...form, cropId: e.target.value || null })}
              >
                <option value="">General (no crop)</option>
                {data.crops.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="rem-date">Due date</label>
              <input
                id="rem-date"
                type="date"
                className="field"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                required
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-secondary" onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {dialog?.kind === 'edit' ? 'Save Changes' : 'Add Reminder'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title="Delete this reminder?"
        message={`"${dialog?.kind === 'delete' ? dialog.reminder.title : ''}" will be permanently removed.`}
        onConfirm={confirmDelete}
        onCancel={() => setDialog(null)}
      />
    </div>
  );
}

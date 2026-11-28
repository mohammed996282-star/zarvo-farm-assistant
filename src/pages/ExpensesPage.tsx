import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, IndianRupee, Wallet } from 'lucide-react';
import { EXPENSE_CATEGORIES, type Expense, type FarmData } from '@/types';
import { formatDate, formatRupees, todayISO } from '@/lib/format';
import { uid } from '@/lib/data';
import { ConfirmDialog, EmptyState, Modal, PageHeader } from '@/components/ui';

interface ExpensesPageProps {
  data: FarmData;
  update: (fn: (d: FarmData) => FarmData) => void;
}

type DialogState =
  | { kind: 'new' }
  | { kind: 'edit'; expense: Expense }
  | { kind: 'delete'; expense: Expense }
  | null;

const emptyExpense: Omit<Expense, 'id'> = {
  cropId: null,
  category: 'Fertiliser',
  description: '',
  amount: 0,
  date: todayISO(),
};

const BAR_COLORS = [
  'bg-leaf-500',
  'bg-sun-500',
  'bg-sky-500',
  'bg-chilli-500',
  'bg-soil-500',
  'bg-emerald-400',
  'bg-orange-400',
  'bg-teal-500',
  'bg-stone-400',
];

export function ExpensesPage({ data, update }: ExpensesPageProps) {
  const [dialog, setDialog] = useState<DialogState>(null);
  const [form, setForm] = useState(emptyExpense);
  const [filterCrop, setFilterCrop] = useState<string>('all');

  const cropName = (id: string | null) =>
    id ? data.crops.find((c) => c.id === id)?.name ?? 'General' : 'General';

  const sorted = useMemo(
    () => [...data.expenses].sort((a, b) => b.date.localeCompare(a.date)),
    [data.expenses]
  );

  const filtered = filterCrop === 'all'
    ? sorted
    : sorted.filter((e) => e.cropId === filterCrop);

  const filteredTotal = filtered.reduce((s, e) => s + e.amount, 0);
  const grandTotal = sorted.reduce((s, e) => s + e.amount, 0);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of data.expenses) {
      map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([cat, amount], i) => ({
        category: cat,
        amount,
        share: grandTotal > 0 ? (amount / grandTotal) * 100 : 0,
        color: BAR_COLORS[i % BAR_COLORS.length],
      }));
  }, [data.expenses, grandTotal]);

  const openNew = () => {
    setForm({ ...emptyExpense, cropId: data.crops[0]?.id ?? null });
    setDialog({ kind: 'new' });
  };

  const openEdit = (expense: Expense) => {
    setForm({ ...expense });
    setDialog({ kind: 'edit', expense });
  };

  const save = () => {
    if (!form.description.trim() || form.amount <= 0) return;
    const saved = { ...form, description: form.description.trim() } as Expense;
    if (dialog?.kind === 'edit') {
      update((d) => ({
        ...d,
        expenses: d.expenses.map((e) => (e.id === saved.id ? saved : e)),
      }));
    } else {
      update((d) => ({ ...d, expenses: [{ ...saved, id: uid() }, ...d.expenses] }));
    }
    setDialog(null);
  };

  const confirmDelete = () => {
    if (dialog?.kind !== 'delete') return;
    const id = dialog.expense.id;
    update((d) => ({ ...d, expenses: d.expenses.filter((e) => e.id !== id) }));
    setDialog(null);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Expenses"
        subtitle={`Total spent so far: ${formatRupees(grandTotal)}`}
        action={
          <button className="btn-primary" onClick={openNew}>
            <Plus size={16} /> Add Expense
          </button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-leaf-950">All Expenses</h2>
            <select
              className="field w-auto py-1.5 text-xs"
              value={filterCrop}
              onChange={(e) => setFilterCrop(e.target.value)}
              aria-label="Filter by crop"
            >
              <option value="all">All crops</option>
              <option value="none">General (no crop)</option>
              {data.crops.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Wallet size={22} />}
              title="No expenses recorded"
              message="Track what you spend on seeds, fertiliser, labour and more to understand your costs."
              action={
                <button className="btn-primary" onClick={openNew}>
                  <Plus size={16} /> Add your first expense
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-sm">
                <thead>
                  <tr className="border-b border-leaf-100 text-left text-xs uppercase tracking-wide text-leaf-900/50">
                    <th className="pb-2 pr-3 font-semibold">Date</th>
                    <th className="pb-2 pr-3 font-semibold">Description</th>
                    <th className="pb-2 pr-3 font-semibold">Crop</th>
                    <th className="pb-2 pr-3 text-right font-semibold">Amount</th>
                    <th className="pb-2 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-leaf-100">
                  {filtered.map((e) => (
                    <tr key={e.id} className="group transition hover:bg-cream-50">
                      <td className="py-2.5 pr-3 whitespace-nowrap text-leaf-900/70">{formatDate(e.date)}</td>
                      <td className="py-2.5 pr-3">
                        <p className="font-medium text-leaf-950">{e.description}</p>
                        <span className="chip mt-0.5 bg-leaf-50 text-leaf-700">{e.category}</span>
                      </td>
                      <td className="py-2.5 pr-3 text-leaf-900/70">{cropName(e.cropId)}</td>
                      <td className="py-2.5 pr-3 text-right font-bold text-leaf-950 whitespace-nowrap">
                        {formatRupees(e.amount)}
                      </td>
                      <td className="py-2.5 text-right">
                        <span className="inline-flex gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition">
                          <button
                            className="rounded-md p-1.5 text-leaf-700 hover:bg-leaf-100"
                            onClick={() => openEdit(e)}
                            aria-label="Edit expense"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            className="rounded-md p-1.5 text-chilli-500 hover:bg-chilli-100"
                            onClick={() => setDialog({ kind: 'delete', expense: e })}
                            aria-label="Delete expense"
                          >
                            <Trash2 size={14} />
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-leaf-200">
                    <td colSpan={3} className="py-2.5 font-semibold text-leaf-900">
                      {filterCrop === 'all' ? 'Grand total' : 'Filtered total'}
                    </td>
                    <td className="py-2.5 text-right font-bold text-leaf-800 whitespace-nowrap">
                      {formatRupees(filteredTotal)}
                    </td>
                    <td />
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card p-5">
          <h2 className="mb-4 font-display text-lg font-semibold text-leaf-950">By Category</h2>
          {byCategory.length === 0 ? (
            <p className="py-6 text-center text-sm text-leaf-900/50">
              Add expenses to see the breakdown here.
            </p>
          ) : (
            <ul className="space-y-3.5">
              {byCategory.map((row) => (
                <li key={row.category}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-leaf-950">{row.category}</span>
                    <span className="font-semibold text-leaf-900/70">{formatRupees(row.amount)}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-leaf-100">
                    <div
                      className={`h-full rounded-full ${row.color} transition-all duration-500`}
                      style={{ width: `${Math.max(row.share, 2)}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-leaf-900/40">{row.share.toFixed(0)}% of total</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Modal
        open={dialog?.kind === 'new' || dialog?.kind === 'edit'}
        title={dialog?.kind === 'edit' ? 'Edit Expense' : 'Add Expense'}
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
            <label className="field-label" htmlFor="exp-desc">Description</label>
            <input
              id="exp-desc"
              className="field"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="e.g. NPK fertiliser 5 kg"
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="exp-amount">Amount (₹)</label>
              <input
                id="exp-amount"
                type="number"
                min="1"
                step="1"
                className="field"
                value={form.amount || ''}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) || 0 })}
                placeholder="0"
                required
              />
            </div>
            <div>
              <label className="field-label" htmlFor="exp-date">Date</label>
              <input
                id="exp-date"
                type="date"
                className="field"
                value={form.date}
                max={todayISO()}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="field-label" htmlFor="exp-category">Category</label>
              <select
                id="exp-category"
                className="field"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="exp-crop">Crop (optional)</label>
              <select
                id="exp-crop"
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
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-secondary" onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {dialog?.kind === 'edit' ? 'Save Changes' : 'Add Expense'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title="Delete this expense?"
        message={`"${dialog?.kind === 'delete' ? dialog.expense.description : ''}" (${formatRupees(dialog?.kind === 'delete' ? dialog.expense.amount : 0)}) will be permanently removed.`}
        onConfirm={confirmDelete}
        onCancel={() => setDialog(null)}
      />
    </div>
  );
}

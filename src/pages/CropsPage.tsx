import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, ClipboardList, Sprout } from 'lucide-react';
import {
  ACTIVITY_TYPES,
  GROWTH_STAGES,
  type Activity,
  type ActivityType,
  type Crop,
  type FarmData,
  type GrowthStage,
} from '@/types';
import {
  ACTIVITY_STYLE,
  STAGE_BAR_COLOR,
  formatDate,
  lifecyclePercent,
  stageIndex,
  todayISO,
} from '@/lib/format';
import { uid } from '@/lib/data';
import { ConfirmDialog, EmptyState, Modal, PageHeader } from '@/components/ui';
import { cn } from '@/lib/cn';

interface CropsProps {
  data: FarmData;
  update: (fn: (d: FarmData) => FarmData) => void;
}

type DialogState =
  | { kind: 'crop-new' }
  | { kind: 'crop-edit'; crop: Crop }
  | { kind: 'activity-new' }
  | { kind: 'activity-edit'; activity: Activity }
  | { kind: 'delete-crop'; crop: Crop }
  | { kind: 'delete-activity'; activity: Activity }
  | null;

const emptyCrop: Omit<Crop, 'id'> = {
  name: '',
  variety: '',
  plantingDate: todayISO(),
  acreage: 1,
  growthStage: 'Sown / Planted',
  notes: '',
};

const emptyActivity: Omit<Activity, 'id'> = {
  cropId: '',
  type: 'Watering',
  date: todayISO(),
  notes: '',
};

export function CropsPage({ data, update }: CropsProps) {
  const [dialog, setDialog] = useState<DialogState>(null);
  const [cropForm, setCropForm] = useState(emptyCrop);
  const [activityForm, setActivityForm] = useState(emptyActivity);
  const [expandedCrop, setExpandedCrop] = useState<string | null>(null);

  const openCropDialog = (crop?: Crop) => {
    if (crop) {
      setCropForm({ ...crop });
      setDialog({ kind: 'crop-edit', crop });
    } else {
      setCropForm({ ...emptyCrop });
      setDialog({ kind: 'crop-new' });
    }
  };

  const openActivityDialog = (activity?: Activity) => {
    if (activity) {
      setActivityForm({ ...activity });
      setDialog({ kind: 'activity-edit', activity });
    } else {
      setActivityForm({
        ...emptyActivity,
        cropId: data.crops[0]?.id ?? '',
      });
      setDialog({ kind: 'activity-new' });
    }
  };

  const saveCrop = () => {
    if (!cropForm.name.trim()) return;
    const saved = { ...cropForm, name: cropForm.name.trim() } as Crop;
    if (dialog?.kind === 'crop-edit') {
      update((d) => ({
        ...d,
        crops: d.crops.map((c) => (c.id === saved.id ? saved : c)),
      }));
    } else {
      update((d) => ({ ...d, crops: [...d.crops, { ...saved, id: uid() }] }));
    }
    setDialog(null);
  };

  const deleteCrop = (crop: Crop) => {
    update((d) => ({
      ...d,
      crops: d.crops.filter((c) => c.id !== crop.id),
      activities: d.activities.filter((a) => a.cropId !== crop.id),
      expenses: d.expenses.map((e) => (e.cropId === crop.id ? { ...e, cropId: null } : e)),
      reminders: d.reminders.map((r) => (r.cropId === crop.id ? { ...r, cropId: null } : r)),
    }));
    setDialog(null);
  };

  const saveActivity = () => {
    if (!activityForm.cropId) return;
    const saved = { ...activityForm, notes: activityForm.notes.trim() } as Activity;
    if (dialog?.kind === 'activity-edit') {
      update((d) => ({
        ...d,
        activities: d.activities.map((a) => (a.id === saved.id ? saved : a)),
      }));
    } else {
      update((d) => ({
        ...d,
        activities: [...d.activities, { ...saved, id: uid() }],
      }));
    }
    setDialog(null);
  };

  const deleteActivity = (activity: Activity) => {
    update((d) => ({
      ...d,
      activities: d.activities.filter((a) => a.id !== activity.id),
    }));
    setDialog(null);
  };

  const advanceStage = (crop: Crop) => {
    const i = stageIndex(crop.growthStage);
    if (i >= GROWTH_STAGES.length - 1) return;
    const next = GROWTH_STAGES[i + 1];
    update((d) => ({
      ...d,
      crops: d.crops.map((c) => (c.id === crop.id ? { ...c, growthStage: next } : c)),
    }));
  };

  const activitiesByCrop = useMemo(() => {
    const map = new Map<string, Activity[]>();
    for (const a of data.activities) {
      const list = map.get(a.cropId) ?? [];
      list.push(a);
      map.set(a.cropId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => b.date.localeCompare(a.date));
    }
    return map;
  }, [data.activities]);

  const expenseByCrop = useMemo(() => {
    const map = new Map<string | null, number>();
    for (const e of data.expenses) {
      map.set(e.cropId, (map.get(e.cropId) ?? 0) + e.amount);
    }
    return map;
  }, [data.expenses]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Crops"
        subtitle={`${data.crops.length} crop${data.crops.length === 1 ? '' : 's'} on your farm`}
        action={
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={() => openActivityDialog()}>
              <ClipboardList size={16} /> Log Activity
            </button>
            <button className="btn-primary" onClick={() => openCropDialog()}>
              <Plus size={16} /> Add Crop
            </button>
          </div>
        }
      />

      {data.crops.length === 0 ? (
        <EmptyState
          icon={<Sprout size={22} />}
          title="No crops planted"
          message="Add a crop to start tracking its planting date, acreage and growth lifecycle."
          action={
            <button className="btn-primary" onClick={() => openCropDialog()}>
              <Plus size={16} /> Add your first crop
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {data.crops.map((crop) => {
            const pct = lifecyclePercent(crop.growthStage);
            const isLast = stageIndex(crop.growthStage) >= GROWTH_STAGES.length - 1;
            const cropActivities = activitiesByCrop.get(crop.id) ?? [];
            const spent = expenseByCrop.get(crop.id) ?? 0;
            const open = expandedCrop === crop.id;
            return (
              <div key={crop.id} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold text-leaf-950">
                      {crop.name}
                      <span className="ml-2 text-xs font-normal text-leaf-900/50">{crop.variety}</span>
                    </h3>
                    <p className="mt-0.5 text-xs text-leaf-900/55">
                      Planted {formatDate(crop.plantingDate)} · {crop.acreage} acre
                      {spent > 0 && ` · ${'\u20B9'}${spent.toLocaleString('en-IN')} spent`}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      className="rounded-lg p-2 text-leaf-700 transition hover:bg-leaf-100"
                      onClick={() => openCropDialog(crop)}
                      aria-label={`Edit ${crop.name}`}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="rounded-lg p-2 text-chilli-500 transition hover:bg-chilli-100"
                      onClick={() => setDialog({ kind: 'delete-crop', crop })}
                      aria-label={`Delete ${crop.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {crop.notes && (
                  <p className="mt-2 rounded-lg bg-cream-100 px-3 py-2 text-xs text-leaf-900/70">{crop.notes}</p>
                )}

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-leaf-800">{crop.growthStage}</span>
                    <span className="text-leaf-900/50">{pct}% of lifecycle</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-leaf-100">
                    <div
                      className={cn('h-full rounded-full transition-all duration-500', STAGE_BAR_COLOR[crop.growthStage])}
                      style={{ width: `${Math.max(pct, 6)}%` }}
                    />
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    {!isLast ? (
                      <button
                        className="btn-secondary flex-1 text-xs"
                        onClick={() => advanceStage(crop)}
                      >
                        Advance to {GROWTH_STAGES[stageIndex(crop.growthStage) + 1]}
                      </button>
                    ) : (
                      <span className="chip flex-1 justify-center bg-leaf-100 text-leaf-800">
                        Lifecycle complete
                      </span>
                    )}
                    <button
                      className="btn-ghost text-xs"
                      onClick={() => setExpandedCrop(open ? null : crop.id)}
                      aria-expanded={open}
                    >
                      {open ? 'Hide' : 'Activities'} ({cropActivities.length})
                    </button>
                  </div>
                </div>

                {open && (
                  <div className="mt-3 rounded-xl bg-cream-50 p-3 animate-fade-up">
                    {cropActivities.length === 0 ? (
                      <p className="py-2 text-center text-xs text-leaf-900/50">
                        No activities for this crop yet.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {cropActivities.slice(0, 8).map((a) => (
                          <li key={a.id} className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className={cn('chip', ACTIVITY_STYLE[a.type].label)}>
                                {ACTIVITY_STYLE[a.type].icon} {a.type}
                              </span>
                              <p className="mt-1 text-xs text-leaf-900/60">
                                {formatDate(a.date)}
                                {a.notes && ` — ${a.notes}`}
                              </p>
                            </div>
                            <div className="flex shrink-0 gap-0.5">
                              <button
                                className="rounded-md p-1.5 text-leaf-700 hover:bg-leaf-100"
                                onClick={() => openActivityDialog(a)}
                                aria-label="Edit activity"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                className="rounded-md p-1.5 text-chilli-500 hover:bg-chilli-100"
                                onClick={() => setDialog({ kind: 'delete-activity', activity: a })}
                                aria-label="Delete activity"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                    <button
                      className="btn-secondary mt-3 w-full text-xs"
                      onClick={() => {
                        setActivityForm({ ...emptyActivity, cropId: crop.id });
                        setDialog({ kind: 'activity-new' });
                      }}
                    >
                      <Plus size={14} /> Add activity for {crop.name}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Crop form */}
      <Modal
        open={dialog?.kind === 'crop-new' || dialog?.kind === 'crop-edit'}
        title={dialog?.kind === 'crop-edit' ? 'Edit Crop' : 'Add Crop'}
        onClose={() => setDialog(null)}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            saveCrop();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="crop-name">Crop name</label>
              <input
                id="crop-name"
                className="field"
                value={cropForm.name}
                onChange={(e) => setCropForm({ ...cropForm, name: e.target.value })}
                placeholder="e.g. Tomato"
                required
              />
            </div>
            <div>
              <label className="field-label" htmlFor="crop-variety">Variety</label>
              <input
                id="crop-variety"
                className="field"
                value={cropForm.variety}
                onChange={(e) => setCropForm({ ...cropForm, variety: e.target.value })}
                placeholder="e.g. Arka Rakshak"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="crop-date">Planting date</label>
              <input
                id="crop-date"
                type="date"
                className="field"
                value={cropForm.plantingDate}
                onChange={(e) => setCropForm({ ...cropForm, plantingDate: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="field-label" htmlFor="crop-acreage">Acreage</label>
              <input
                id="crop-acreage"
                type="number"
                min="0.05"
                step="0.05"
                className="field"
                value={cropForm.acreage}
                onChange={(e) =>
                  setCropForm({ ...cropForm, acreage: Number(e.target.value) || 0 })
                }
                required
              />
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="crop-stage">Growth stage</label>
            <select
              id="crop-stage"
              className="field"
              value={cropForm.growthStage}
              onChange={(e) =>
                setCropForm({ ...cropForm, growthStage: e.target.value as GrowthStage })
              }
            >
              {GROWTH_STAGES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="crop-notes">Notes</label>
            <textarea
              id="crop-notes"
              className="field min-h-20"
              value={cropForm.notes ?? ''}
              onChange={(e) => setCropForm({ ...cropForm, notes: e.target.value })}
              placeholder="Anything to remember about this crop…"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-secondary" onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {dialog?.kind === 'crop-edit' ? 'Save Changes' : 'Add Crop'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Activity form */}
      <Modal
        open={dialog?.kind === 'activity-new' || dialog?.kind === 'activity-edit'}
        title={dialog?.kind === 'activity-edit' ? 'Edit Activity' : 'Log Farming Activity'}
        onClose={() => setDialog(null)}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            saveActivity();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="act-crop">Crop</label>
              <select
                id="act-crop"
                className="field"
                value={activityForm.cropId}
                onChange={(e) => setActivityForm({ ...activityForm, cropId: e.target.value })}
                required
              >
                <option value="" disabled>Select crop</option>
                {data.crops.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="act-type">Activity</label>
              <select
                id="act-type"
                className="field"
                value={activityForm.type}
                onChange={(e) =>
                  setActivityForm({ ...activityForm, type: e.target.value as ActivityType })
                }
              >
                {ACTIVITY_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="act-date">Date</label>
            <input
              id="act-date"
              type="date"
              className="field"
              value={activityForm.date}
              max={todayISO()}
              onChange={(e) => setActivityForm({ ...activityForm, date: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="field-label" htmlFor="act-notes">Notes</label>
            <textarea
              id="act-notes"
              className="field min-h-20"
              value={activityForm.notes}
              onChange={(e) => setActivityForm({ ...activityForm, notes: e.target.value })}
              placeholder="e.g. Sprayed 3ml neem per litre in the evening"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-secondary" onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {dialog?.kind === 'activity-edit' ? 'Save Changes' : 'Log Activity'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={dialog?.kind === 'delete-crop'}
        title="Delete this crop?"
        message={`"${dialog?.kind === 'delete-crop' ? dialog.crop.name : ''}" and all of its logged activities will be removed. Expenses linked to it will stay but become uncategorised.`}
        onConfirm={() => dialog?.kind === 'delete-crop' && deleteCrop(dialog.crop)}
        onCancel={() => setDialog(null)}
      />

      <ConfirmDialog
        open={dialog?.kind === 'delete-activity'}
        title="Delete this activity?"
        message="This logged activity will be permanently removed."
        onConfirm={() =>
          dialog?.kind === 'delete-activity' && deleteActivity(dialog.activity)
        }
        onCancel={() => setDialog(null)}
      />
    </div>
  );
}

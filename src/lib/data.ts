import { useCallback, useEffect, useState } from 'react';
import type {
  Activity,
  Crop,
  DiaryEntry,
  Expense,
  FarmData,
  Income,
  Reminder,
} from '@/types';

const STORAGE_KEY = 'zarvo-farm-data-v1';

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function daysAhead(n: number): string {
  return daysAgo(-n);
}

export function sampleData(): FarmData {
  const crops: Crop[] = [
    {
      id: 'crop-tomato',
      name: 'Tomato',
      variety: 'Arka Rakshak',
      plantingDate: daysAgo(62),
      acreage: 0.5,
      growthStage: 'Fruiting',
      notes: 'Staking done on 40th day. Watch for leaf curl virus.',
    },
    {
      id: 'crop-banana',
      name: 'Banana',
      variety: 'Nendran',
      plantingDate: daysAgo(150),
      acreage: 1.2,
      growthStage: 'Flowering',
      notes: 'Propping done for 3 plants after monsoon wind.',
    },
    {
      id: 'crop-chilli',
      name: 'Green Chilli',
      variety: 'Kanthari Local',
      plantingDate: daysAgo(38),
      acreage: 0.25,
      growthStage: 'Vegetative',
      notes: 'Nursery raised, transplanted on day 25.',
    },
  ];

  const activities: Activity[] = [
    { id: 'a1', cropId: 'crop-tomato', type: 'Watering', date: daysAgo(0), notes: 'Drip irrigation, 45 minutes, morning.' },
    { id: 'a2', cropId: 'crop-banana', type: 'Fertilising', date: daysAgo(1), notes: 'Applied 250g urea per plant around the base.' },
    { id: 'a3', cropId: 'crop-chilli', type: 'Pesticide', date: daysAgo(2), notes: 'Neem oil spray 3ml/litre, evening, light wind.' },
    { id: 'a4', cropId: 'crop-tomato', type: 'Weeding', date: daysAgo(3), notes: 'Removed weeds along the ridge, mulched with dry leaves.' },
    { id: 'a5', cropId: 'crop-banana', type: 'Watering', date: daysAgo(4), notes: 'Basin irrigation before fertiliser application.' },
    { id: 'a6', cropId: 'crop-tomato', type: 'Fertilising', date: daysAgo(6), notes: 'Top dressing with 19:19:19 through drip.' },
    { id: 'a7', cropId: 'crop-chilli', type: 'Watering', date: daysAgo(5), notes: 'Hand watering twice, hot afternoon.' },
  ];

  const expenses: Expense[] = [
    { id: 'e1', cropId: 'crop-tomato', category: 'Fertiliser', description: 'NPK 19:19:19, 5 kg', amount: 1450, date: daysAgo(7) },
    { id: 'e2', cropId: 'crop-banana', category: 'Labour', description: 'Fertiliser application, 1 worker', amount: 800, date: daysAgo(1) },
    { id: 'e3', cropId: 'crop-chilli', category: 'Pesticide', description: 'Neem oil 1 litre', amount: 420, date: daysAgo(2) },
    { id: 'e4', cropId: 'crop-tomato', category: 'Seeds & Saplings', description: 'Arka Rakshak seedlings, 200 nos', amount: 600, date: daysAgo(62) },
    { id: 'e5', cropId: 'crop-banana', category: 'Irrigation', description: 'Pump diesel refill', amount: 1100, date: daysAgo(9) },
    { id: 'e6', cropId: 'crop-chilli', category: 'Seeds & Saplings', description: 'Nursery bags and cocopeat', amount: 350, date: daysAgo(40) },
    { id: 'e7', cropId: null, category: 'Transport', description: 'Trip to Idukki market', amount: 650, date: daysAgo(4) },
  ];

  const reminders: Reminder[] = [
    { id: 'r1', title: 'Spray Bordeaux mixture on banana', cropId: 'crop-banana', dueDate: daysAhead(2), completed: false },
    { id: 'r2', title: 'Stake remaining tomato plants', cropId: 'crop-tomato', dueDate: daysAhead(1), completed: false },
    { id: 'r3', title: 'Book tractor for land prep (next season)', cropId: null, dueDate: daysAhead(10), completed: false },
    { id: 'r4', title: 'Order neem oil before stock runs out', cropId: null, dueDate: daysAgo(1), completed: false },
    { id: 'r5', title: 'First side-dressing for chilli', cropId: 'crop-chilli', dueDate: daysAgo(3), completed: true },
  ];

  const diary: DiaryEntry[] = [
    {
      id: 'd1',
      text: 'Visited the tomato plot in the morning. Fruiting looks strong this week. Sprayed neem on the chilli nursery in the evening because of a few aphids near the bund.',
      date: new Date(Date.now() - 2 * 864e5).toISOString(),
      source: 'voice',
    },
    {
      id: 'd2',
      text: 'Banana propping completed after the wind. Applied urea the next day with one helper. Cost 800 rupees.',
      date: new Date(Date.now() - 5 * 864e5).toISOString(),
      source: 'wispr',
    },
  ];

  const income: Income[] = [
    { id: 'i1', cropId: 'crop-tomato', source: 'Tomato sale — local market', amount: 3200, date: daysAgo(3) },
    { id: 'i2', cropId: 'crop-banana', source: 'Nendran bunch pre-order', amount: 5000, date: daysAgo(6) },
  ];

  return { crops, activities, expenses, income, reminders, diary };
}

function loadData(): FarmData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FarmData>;
      return {
        crops: parsed.crops ?? [],
        activities: parsed.activities ?? [],
        expenses: parsed.expenses ?? [],
        income: parsed.income ?? [],
        reminders: parsed.reminders ?? [],
        diary: parsed.diary ?? [],
      };
    }
  } catch {
    // corrupt storage falls through to sample data
  }
  const seed = sampleData();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  } catch {
    // storage may be full or unavailable; app still works in-memory
  }
  return seed;
}

export function useFarmData() {
  const [data, setData] = useState<FarmData>(loadData);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore quota errors
    }
  }, [data]);

  const resetToSample = useCallback(() => {
    setData(sampleData());
  }, []);

  const clearAll = useCallback(() => {
    setData({ crops: [], activities: [], expenses: [], income: [], reminders: [], diary: [] });
  }, []);

  return { data, setData, resetToSample, clearAll };
}

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

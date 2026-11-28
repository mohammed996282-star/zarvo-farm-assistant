export type GrowthStage =
  | 'Sown / Planted'
  | 'Germination'
  | 'Vegetative'
  | 'Flowering'
  | 'Fruiting'
  | 'Ready to Harvest'
  | 'Harvested';

export const GROWTH_STAGES: GrowthStage[] = [
  'Sown / Planted',
  'Germination',
  'Vegetative',
  'Flowering',
  'Fruiting',
  'Ready to Harvest',
  'Harvested',
];

export type ActivityType =
  | 'Watering'
  | 'Fertilising'
  | 'Pesticide'
  | 'Weeding'
  | 'Harvesting'
  | 'Other';

export const ACTIVITY_TYPES: ActivityType[] = [
  'Watering',
  'Fertilising',
  'Pesticide',
  'Weeding',
  'Harvesting',
  'Other',
];

export interface Crop {
  id: string;
  name: string;
  variety: string;
  plantingDate: string; // yyyy-mm-dd
  acreage: number;
  growthStage: GrowthStage;
  notes?: string;
}

export interface Activity {
  id: string;
  cropId: string;
  type: ActivityType;
  date: string; // yyyy-mm-dd
  notes: string;
}

export interface Expense {
  id: string;
  cropId: string | null;
  category: string;
  description: string;
  amount: number;
  date: string; // yyyy-mm-dd
}

export interface Reminder {
  id: string;
  title: string;
  cropId: string | null;
  dueDate: string; // yyyy-mm-dd
  completed: boolean;
}

export interface DiaryEntry {
  id: string;
  text: string;
  date: string; // ISO datetime
  source: 'typed' | 'voice' | 'wispr';
}

export const EXPENSE_CATEGORIES = [
  'Seeds & Saplings',
  'Fertiliser',
  'Pesticide',
  'Labour',
  'Irrigation',
  'Equipment',
  'Transport',
  'Fuel',
  'Other',
] as const;

export interface Income {
  id: string;
  cropId: string | null;
  source: string;
  amount: number;
  date: string; // yyyy-mm-dd
}

export type LanguageCode = 'en' | 'ml' | 'hi' | 'ta' | 'kn';

export interface LanguageDef {
  code: LanguageCode;
  label: string;
  native: string;
  speech: string; // BCP-47 tag for speech recognition / TTS
}

export const LANGUAGES: LanguageDef[] = [
  { code: 'en', label: 'English', native: 'English', speech: 'en-IN' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം', speech: 'ml-IN' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', speech: 'hi-IN' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்', speech: 'ta-IN' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ', speech: 'kn-IN' },
];

export interface FarmData {
  crops: Crop[];
  activities: Activity[];
  expenses: Expense[];
  income: Income[];
  reminders: Reminder[];
  diary: DiaryEntry[];
}

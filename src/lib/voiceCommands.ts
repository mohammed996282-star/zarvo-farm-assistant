import type { ActivityType, Crop, FarmData, GrowthStage, LanguageCode } from '@/types';
import { GROWTH_STAGES } from '@/types';
import { uid } from '@/lib/data';
import { todayISO } from '@/lib/format';

export interface ParsedCommand {
  intent:
    | 'none'
    | 'cancel'
    | 'confirm'
    | 'deny'
    | 'summary'
    | 'help'
    | 'add_expense'
    | 'add_income'
    | 'add_crop'
    | 'add_activity'
    | 'add_reminder'
    | 'complete_reminder'
    | 'delete_crop'
    | 'delete_reminder'
    | 'show_crop'
    | 'query_spend_month'
    | 'query_earn_month'
    | 'query_balance'
    | 'query_spend_total'
    | 'query_profit'
    | 'query_tasks'
    | 'query_tasks_today'
    | 'show_income'
    | 'show_expenses'
    | 'navigate'
    | 'change_language'
    | 'add_diary';
  amount?: number;
  cropId?: string | null;
  cropName?: string;
  area?: number;
  activityType?: ActivityType;
  description?: string;
  dueDate?: string;
  page?: string;
  language?: LanguageCode;
}

const CROP_ALIASES: Record<string, string[]> = {
  tomato: ['tomato', 'tamatar', 'thakkali', 'തക്കാളി', 'टमाटर', 'தக்காளி', 'ಟೊಮ್ಯಾಟೊ'],
  banana: ['banana', 'kela', 'kele', 'nendran', 'വാഴ', 'केला', 'வாழை', 'ಬಾಳೆ'],
  chilli: ['chilli', 'chili', 'mirchi', 'mirch', 'kanthari', 'ചമ്മന്തി', 'കന്താരി', 'मिर्च', 'மிளகாய்', 'ಮೆಣಸಿನಕಾಯಿ'],
  rice: ['rice', 'chaval', 'paddy', 'നെല്ല്', 'चावल', 'அரிசி', 'ಅಕ್ಕಿ'],
  coconut: ['coconut', 'nariyal', 'തേങ്ങ', 'नारियल', 'தேங்காய்', 'ಕೊಬ್ಬರಿ'],
  onion: ['onion', 'pyaz', 'ഉള്ളി', 'प्याज', 'வெங்காயம்', 'ಈರುಳ್ಳಿ'],
  potato: ['potato', 'aloo', 'urulai', 'കിഴങ്ങ്', 'आलू', 'உருளை', 'ಆಲೂಗಡ್ಡೆ'],
};

const CROP_GLOSSARY = [
  ...new Set(Object.values(CROP_ALIASES).flat()),
];

const ACTIVITY_KEYWORDS: Array<[ActivityType, string[]]> = [
  ['Watering', ['water', 'watering', 'irrigat', 'pani', 'paani', 'நீர்', 'தண்ணீர்', 'ನೀರು', 'वेलव', 'वेलच']],
  ['Fertilising', ['fertil', 'khaad', 'khad', 'uram', 'உரம்', 'ಗೊಬ್ಬರ', 'खाद', 'गोबर खाद']],
  ['Pesticide', ['pesticide', 'spray', 'insecticide', 'neem', 'keedu', 'കീടനാശിനി', 'स्प्रे', 'மருந்து', 'ಕೀಟನಾಶಕ']],
  ['Weeding', ['weed', 'kharpatvar', 'களை', 'ಕಳೆ', 'निराई']],
  ['Harvesting', ['harvest', 'katayi', 'அறுவடை', 'ಕೊಯ್ಲು', 'फसल काट']],
  ['Other', ['plough', 'உழவு', 'ಉಳುಮೆ', 'जुताई']],
];

const PAGE_ALIASES: Array<[string, string[]]> = [
  ['dashboard', ['dashboard', 'home', 'main', 'डैशबोर्ड', 'ഡാഷ്ബോർഡ്', 'டாஷ்போர்டு', 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್']],
  ['crops', ['crops', 'my crops', 'फसल', 'വിള', 'பயிர்', 'ಬೆಳೆ']],
  ['diary', ['diary', 'journal', 'डायरी', 'ഡയറി', 'நாட்குறிப்பு', 'ಡೈರಿ']],
  ['expenses', ['expenses', 'expense', 'spending', 'खर्च', 'ചെലവ്', 'செலவு', 'ಖರ್ಚು']],
  ['income', ['income', 'earnings', 'आय', 'വരവ്', 'வரவு', 'ಆದಾಯ']],
  ['reminders', ['reminders', 'reminder', 'tasks', 'रिमाइंडर', 'ഓർമ്മ', 'நினைவூட்டல்', 'ಜ್ಞಾಪನೆ']],
  ['assistant', ['assistant', 'help page', 'सहायक', 'അസിസ്റ്റന്റ്', 'உதவியாளர்', 'ಸಹಾಯಕ']],
];

const LANGUAGE_ALIASES: Array<[LanguageCode, string[]]> = [
  ['en', ['english', 'inglis', 'अंग्रेज़ी', 'ഇംഗ്ലീഷ്', 'ஆங்கிலம்', 'ಇಂಗ್ಲಿಷ್']],
  ['ml', ['malayalam', 'മലയാളം', 'மலையாளம்']],
  ['hi', ['hindi', 'हिंदी', 'இந்தி', 'ಹಿಂದಿ']],
  ['ta', ['tamil', 'தமிழ்', 'തമിഴ്']],
  ['kn', ['kannada', 'ಕನ್ನಡ', 'കന്നഡ']],
];

const CANCEL_WORDS = ['cancel', 'never mind', 'nevermind', 'forget it', 'stop', 'रद्द', 'रद्द करें', 'ரத்து', 'റദ്ദാക്കുക', 'ರದ್ದುಮಾಡಿ'];
const CONFIRM_WORDS = ['yes', 'yeah', 'ok', 'okay', 'confirm', 'do it', 'sure', 'हाँ', 'हां', 'ஆம்', 'അതെ', 'ಹೌದು'];
const DENY_WORDS = ['no', 'nope', 'don\'t', 'do not', 'नहीं', 'இல்லை', 'വേണ്ട', 'ಇಲ್ಲ'];

function has(haystack: string, needles: string[]): boolean {
  return needles.some((n) => haystack.includes(n));
}

export function parseAmount(text: string): number | undefined {
  const digits = text.match(/(\d[\d,]{0,9})/);
  if (digits) {
    return parseInt(digits[1].replace(/,/g, ''), 10);
  }
  const wordNums: Record<string, number> = {
    ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, four: 4,
    panch: 5, paanch: 5, five: 5, cheh: 6, six: 6, saat: 7, seven: 7,
    aath: 8, eight: 8, nau: 9, nine: 9, das: 10, ten: 10, hundred: 100,
    hazaar: 1000, hazar: 1000, thousand: 1000, lakh: 100000, lakhs: 100000,
  };
  for (const [word, num] of Object.entries(wordNums)) {
    if (new RegExp(`\\b${word}\\b`).test(text)) return num;
  }
  return undefined;
}

export function parseArea(text: string): number | undefined {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(?:acre|acres|ekar|एकड़|ഏക്കർ|ஏக்கர்|ಎಕರೆ)/);
  return m ? parseFloat(m[1]) : undefined;
}

export function matchCrop(text: string, crops: Crop[]): Crop | undefined {
  const lower = text.toLowerCase();
  for (const crop of crops) {
    const name = crop.name.toLowerCase();
    if (lower.includes(name)) return crop;
    // match first word of a multi-word crop name (e.g. "green chilli")
    const first = name.split(' ')[0];
    if (first.length >= 3 && lower.includes(first)) return crop;
    const aliases = CROP_ALIASES[name.split(' ').pop() ?? ''] ?? [];
    if (aliases.some((a) => lower.includes(a))) return crop;
  }
  // Try glossary for "add crop" naming even when not yet planted
  for (const [canonical, aliases] of Object.entries(CROP_ALIASES)) {
    if (aliases.some((a) => lower.includes(a))) {
      return { id: canonical, name: canonical, variety: '', plantingDate: '', acreage: 0, growthStage: 'Sown / Planted' } as Crop;
    }
  }
  return undefined;
}

function resolveCropForNew(text: string, crops: Crop[]): { name: string } | undefined {
  const matched = matchCrop(text, crops);
  if (matched) return { name: matched.name };
  // Fallback: extract "X" after keywords like "add", "crop"
  const addMatch = text.match(/(?:add|plant|new|grow)\s+(?:a\s+|new\s+)?([a-z\u0900-\u097F\u0B80-\u0BFF\u0C80-\u0CFF\u0D00-\u0D7F]+)(?:\s+crop|\s+பயிர்|\s+बेळെ)?/i);
  if (addMatch) {
    return { name: addMatch[1].charAt(0).toUpperCase() + addMatch[1].slice(1) };
  }
  return undefined;
}

export function matchLanguage(text: string): LanguageCode | undefined {
  const lower = text.toLowerCase();
  for (const [code, aliases] of LANGUAGE_ALIASES) {
    if (aliases.some((a) => lower.includes(a))) return code;
  }
  return undefined;
}

export function matchPage(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const [page, aliases] of PAGE_ALIASES) {
    if (aliases.some((a) => lower.includes(a))) return page;
  }
  return undefined;
}

function detectActivity(text: string): ActivityType | undefined {
  for (const [type, keywords] of ACTIVITY_KEYWORDS) {
    if (has(text, keywords)) return type;
  }
  return undefined;
}

function extractDescription(text: string): string {
  const cleaned = text
    .replace(/\b(i|we)\b/gi, '')
    .replace(/\b(spent|spend|paid|buy|bought|bought for|for)\b/gi, '')
    .replace(/\b(earned|got|received|received from|sold|sell)\b/gi, '')
    .replace(/\b(rupees|rupee|rs|₹)\b/gi, '')
    .replace(/\b(this month|total)\b/gi, '')
    .trim();
  return cleaned.length > 2 ? cleaned : 'Voice entry';
}

export function parseCommand(
  text: string,
  data: FarmData
): ParsedCommand {
  const lower = text.toLowerCase().trim();

  if (has(lower, CANCEL_WORDS)) return { intent: 'cancel' };
  if (has(lower, CONFIRM_WORDS) && lower.split(' ').length <= 3) return { intent: 'confirm' };
  if (has(lower, DENY_WORDS) && lower.split(' ').length <= 3) return { intent: 'deny' };

  const amount = parseAmount(lower);
  const lang = matchLanguage(lower);
  if (lang && /(change|switch|set|use|മാറ്റ|बदल|மாற்ற|ಬದಲಾಯಿಸ)/.test(lower)) {
    return { intent: 'change_language', language: lang };
  }

  // Query: summary
  if (has(lower, ['summary', 'how is my farm', 'farm status', 'daily summary', 'सारांश', 'സമ്മാന്യ', 'ഓൾഡ്', 'சுருக்கம்', 'ಸಾರಾಂಶ']) ||
      /(how (is|are|does)|status of).*(farm|today)/.test(lower)) {
    return { intent: 'summary' };
  }

  // Query: spend/earn this month
  if (has(lower, ['this month', 'इस महीने', 'ഈ മാസം', 'இந்த மாதம்', 'ಈ ತಿಂಗಳು'])) {
    if (has(lower, ['income', 'earn', 'revenue', 'आय', 'വരവ്', 'வரவு', 'ಆದಾಯ'])) return { intent: 'query_earn_month', amount };
    if (has(lower, ['balance', 'profit', 'नफा', 'लाभ', 'लाभ', 'ಲಾಭ'])) return { intent: 'query_balance' };
    return { intent: 'query_spend_month', amount };
  }

  if (/(how much|total).*(spend|spent|expenses|cost)/.test(lower) || has(lower, ['total expenses', 'कुल खर्च', 'ആകെ ചെലവ്', 'மொத்த செலவு', 'ಒಟ್ಟು ಖರ್ಚು'])) {
    return { intent: 'query_spend_total' };
  }

  if (/(how much|total).*(earn|income|revenue|made)/.test(lower) || has(lower, ['total income', 'कुल आय', 'ആകെ വരവ്', 'மொத்த வரவு', 'ಒಟ್ಟು ಆದಾಯ'])) {
    return { intent: 'query_earn_month' };
  }

  // Tasks / reminders view
  if (has(lower, ['tasks', 'reminders', 'what tasks', 'my tasks', 'काम', 'रिमाइंडर', 'ജോലികൾ', 'பணிகள்', 'ಕೆಲಸ'])) {
    if (/(complete|done|finish|mark)/.test(lower)) return { intent: 'complete_reminder' };
    if (/(today|आज|இன்று|இன்னு|ಇಂದು|ഇന്ന്)/.test(lower)) return { intent: 'query_tasks_today' };
    return { intent: 'query_tasks' };
  }

  if (/(what|which).*(task|work).*(today)/.test(lower) || has(lower, ['tasks today', 'today\'s tasks', 'काम आज', 'ഇന്നത്തെ ജോലികൾ', 'இன்றைய பணிகள்', 'ಇಂದಿನ ಕೆಲಸ'])) {
    return { intent: 'query_tasks_today' };
  }

  // Profit
  if (/(profit|loss|gain|मुनाफ|लाभ|லாபம்|ലാഭം|ಲಾಭ)/.test(lower)) {
    return { intent: 'query_profit' };
  }

  // Complete reminder
  if (/(complete|done with|mark|finish)/.test(lower) && has(lower, ['reminder', 'task', 'काम', 'ജോലി'])) {
    return { intent: 'complete_reminder' };
  }

  // Reminder
  if (/(remind|reminder|don't forget|yaad)/.test(lower)) {
    const dueDate = lower.includes('tomorrow') || lower.includes('नाळे') || lower.includes('नाळ')
      ? addDaysISO(1)
      : lower.includes('today') || lower.includes('आज') || lower.includes('ഇന്ന്')
        ? todayISO()
        : undefined;
    return { intent: 'add_reminder', dueDate, description: extractDescription(text) };
  }

  // Delete crop
  if (/(delete|remove|याउट|हटा|നീക്ക|நீக்க|ಅಳಿಸ)/.test(lower)) {
    const crop = matchCrop(lower, data.crops);
    if (crop && /(crop|फसल|വിള|பயிர்|ಬೆಳೆ)/.test(lower)) {
      return { intent: 'delete_crop', cropId: crop.id, cropName: crop.name };
    }
    if (/(reminder|task|काम|ജോലി|பணி|ಕೆಲಸ)/.test(lower)) {
      return { intent: 'delete_reminder' };
    }
  }

  // Income
  if (has(lower, ['income', 'earned', 'earn', 'sold', 'sell', 'revenue', 'आय', 'വരവ്', 'வரவு', 'ಆದಾಯ'])) {
    if (amount !== undefined) {
      return { intent: 'add_income', amount, description: extractDescription(text) };
    }
    if (/(show|open|see|view|का|കാണ|பார்|ನೋಡ)/.test(lower)) return { intent: 'show_income' };
    return { intent: 'query_earn_month' };
  }

  // Expense
  if (has(lower, ['spent', 'spend', 'expense', 'paid', 'cost me', 'buy', 'bought', 'खर्च', 'செலவு', 'ചെലവ്', 'ಖರ್ಚು'])) {
    if (amount !== undefined) {
      return { intent: 'add_expense', amount, description: extractDescription(text) };
    }
    if (/(show|open|see|view|my)/.test(lower)) return { intent: 'show_expenses' };
    return { intent: 'query_spend_total' };
  }

  // Add crop
  if (/(add|plant|new|grow|start)/.test(lower) && has(lower, ['crop', 'seed', 'फसल', 'വിള', 'பயிர்', 'ಬೆಳೆ'])) {
    const name = resolveCropForNew(lower, data.crops);
    const area = parseArea(lower);
    if (name) {
      return { intent: 'add_crop', cropName: name.name, area };
    }
    return { intent: 'add_crop', area };
  }

  // Add activity (also "record that I watered", "I watered my field")
  const activity = detectActivity(lower);
  if (activity) {
    if (/(delete|remove|याउट|हटा|നീക്ക|நீக்க|ಅಳಿಸ)/.test(lower)) {
      // deletion of activities is not supported by voice; ignore
    } else {
      const crop = matchCrop(lower, data.crops);
      return { intent: 'add_activity', activityType: activity, cropId: crop?.id, cropName: crop?.name };
    }
  }

  // Show crop
  if (/(show|status|how is|how are|tell me about|detail)/.test(lower) || /मेरी/.test(lower)) {
    const crop = matchCrop(lower, data.crops);
    if (crop) return { intent: 'show_crop', cropId: crop.id, cropName: crop.name };
  }

  // Navigation ("go back to dashboard" included)
  if (/(dashboard|back|घर|होम)/.test(lower) && /(go|open|show|navigate|switch|jump|back|return)/.test(lower)) {
    return { intent: 'navigate', page: 'dashboard' };
  }
  const page = matchPage(lower);
  if (page && /(go|open|show|navigate|switch|jump|तुर|back)/.test(lower)) {
    return { intent: 'navigate', page };
  }

  // Help
  if (has(lower, ['help', 'what can you do', 'commands', 'मदद', 'സഹായം', 'உதவி', 'ಸಹಾಯ'])) {
    return { intent: 'help' };
  }

  // Diary
  if (/(note|diary|record that|log that)/.test(lower) && text.length > 20) {
    return { intent: 'add_diary', description: text };
  }

  return { intent: 'none' };
}

function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

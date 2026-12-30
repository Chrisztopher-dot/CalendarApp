import { addDays, format } from 'date-fns';
import type { LifeSectionId } from '../types/loom.d.ts';

export type QuickCaptureKind = 'note' | 'event' | 'mood';

export interface ParsedQuickCapture {
  kind: QuickCaptureKind;
  title: string;
  content: string;
  date: string;
  startTime: string;
  endTime: string;
  section: LifeSectionId;
  moodScore: number | null;
  detectedDate: boolean;
  detectedTime: boolean;
  detectedTag: string | null;
}

/**
 * Deterministic, zero-cost local parser for Global Quick Capture (`Cmd/Ctrl + J`).
 * Detects basic dates (`today`/`idag`, `tomorrow`/`imorgon`, `YYYY-MM-DD`, weekdays),
 * times (`18:00`, `18:00-19:30`, `kl 09:30`), `#LifeArea` tags, and quick mood hints.
 */

const SECTION_TAG_MAP: Record<string, LifeSectionId> = {
  work: 'Work',
  arbete: 'Work',
  jobb: 'Work',
  career: 'Work',
  health: 'Health',
  halsa: 'Health',
  hälsa: 'Health',
  traning: 'Health',
  träning: 'Health',
  fitness: 'Health',
  activities: 'Activities',
  aktiviteter: 'Activities',
  social: 'Activities',
  socialt: 'Activities',
  friends: 'Activities',
  vanner: 'Activities',
  vänner: 'Activities',
  hobbies: 'Hobbies',
  hobby: 'Hobbies',
  hobbyer: 'Hobbies',
  creative: 'Hobbies',
  kreativ: 'Hobbies',
  reading: 'Hobbies',
  production: 'Production',
  produktion: 'Production',
  skapande: 'Production',
  code: 'Production',
  design: 'Production',
};

const WEEKDAY_MAP: Record<string, number> = {
  sunday: 0, sun: 0, söndag: 0, sondag: 0, sön: 0,
  monday: 1, mon: 1, måndag: 1, mandag: 1, mån: 1,
  tuesday: 2, tue: 2, tisdag: 2, tis: 2,
  wednesday: 3, wed: 3, onsdag: 3, ons: 3,
  thursday: 4, thu: 4, torsdag: 4, tor: 4,
  friday: 5, fri: 5, fredag: 5, fre: 5,
  saturday: 6, sat: 6, lördag: 6, lordag: 6, lör: 6,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function addMinutesToTime(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = Math.min(23 * 60 + 59, h * 60 + m + minutes);
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function parseQuickCapture(rawInput: unknown, now: Date = new Date()): ParsedQuickCapture {
  const original = String(rawInput ?? '').trim();
  const todayStr = format(now, 'yyyy-MM-dd');

  if (!original) {
    return {
      kind: 'note',
      title: '',
      content: '',
      date: todayStr,
      startTime: '',
      endTime: '',
      section: 'Work',
      moodScore: null,
      detectedDate: false,
      detectedTime: false,
      detectedTag: null,
    };
  }

  let working = original;
  let section: LifeSectionId = 'Work';
  let detectedTag: string | null = null;

  // 1. Extract `#LifeArea` hashtag
  working = working.replace(/(^|\s)#([\p{L}0-9_-]+)/gu, (full, prefix: string, tagWord: string) => {
    const mapped = SECTION_TAG_MAP[tagWord.toLowerCase()];
    if (mapped && !detectedTag) {
      section = mapped;
      detectedTag = `#${tagWord}`;
      return prefix;
    }
    return full;
  });

  // 2. Check for explicit quick mood pattern (e.g. "mood 4", "humör 5/5", "feeling 3")
  let moodScore: number | null = null;
  const moodMatch = working.match(
    /\b(?:mood|humör|humor|feeling|känsla|stimmung|ánimo|humeur|humør|mieliala)\s*[:=]?\s*([1-5])(?:\s*\/\s*5)?\b/i
  );
  if (moodMatch) {
    moodScore = Number(moodMatch[1]);
    working = working.replace(moodMatch[0], ' ');
  }

  // 3. Extract explicit ISO date (YYYY-MM-DD) or relative keywords
  let date = todayStr;
  let detectedDate = false;

  const isoMatch = working.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch && isValidCalendarDate(isoMatch[1])) {
    date = isoMatch[1];
    detectedDate = true;
    working = working.replace(isoMatch[0], ' ');
  } else if (/\b(?:tomorrow|imorgon|i\s+morgon|morgen|mañana|demain|huomenna)\b/i.test(working)) {
    date = format(addDays(now, 1), 'yyyy-MM-dd');
    detectedDate = true;
    working = working.replace(/\b(?:tomorrow|imorgon|i\s+morgon|morgen|mañana|demain|huomenna)\b/i, ' ');
  } else if (/\b(?:today|idag|i\s+dag|heute|hoy|aujourd'hui|tänään)\b/i.test(working)) {
    date = todayStr;
    detectedDate = true;
    working = working.replace(/\b(?:today|idag|i\s+dag|heute|hoy|aujourd'hui|tänään)\b/i, ' ');
  } else {
    const dayRegex =
      /\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday|söndag|sondag|måndag|mandag|tisdag|onsdag|torsdag|fredag|lördag|lordag)\b/i;
    const dayMatch = working.match(dayRegex);
    if (dayMatch) {
      const targetDow = WEEKDAY_MAP[dayMatch[1].toLowerCase()];
      const curDow = now.getDay();
      let delta = (targetDow - curDow + 7) % 7;
      if (delta === 0) delta = 7;
      date = format(addDays(now, delta), 'yyyy-MM-dd');
      detectedDate = true;
      working = working.replace(dayMatch[0], ' ');
    }
  }

  // 4. Extract time range (`18:00-19:30`) or single time (`kl 18:00`, `18:00`, `9.30`)
  let startTime = '';
  let endTime = '';
  let detectedTime = false;

  const rangeMatch = working.match(
    /\b(?:kl\.?\s*|at\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)\s*[-–]\s*([01]?\d|2[0-3])[:.]([0-5]\d)\b/i
  );
  if (rangeMatch) {
    const s = `${pad2(Number(rangeMatch[1]))}:${rangeMatch[2]}`;
    const e = `${pad2(Number(rangeMatch[3]))}:${rangeMatch[4]}`;
    if (e >= s) {
      startTime = s;
      endTime = e;
      detectedTime = true;
      working = working.replace(rangeMatch[0], ' ');
    }
  } else {
    const singleMatch = working.match(/\b(?:kl\.?\s*|at\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)\b/i);
    if (singleMatch) {
      startTime = `${pad2(Number(singleMatch[1]))}:${singleMatch[2]}`;
      endTime = addMinutesToTime(startTime, 45);
      detectedTime = true;
      working = working.replace(singleMatch[0], ' ');
    }
  }

  const cleanedText = working
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '')
    .trim();

  let kind: QuickCaptureKind = 'note';
  if (moodScore !== null && !detectedTime) {
    kind = 'mood';
  } else if (detectedTime || detectedDate) {
    kind = 'event';
  }

  return {
    kind,
    title: cleanedText || original,
    content: cleanedText || original,
    date,
    startTime: startTime || '09:00',
    endTime: endTime || '09:45',
    section,
    moodScore,
    detectedDate,
    detectedTime,
    detectedTag,
  };
}

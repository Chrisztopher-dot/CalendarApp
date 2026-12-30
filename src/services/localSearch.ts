import { isSealedCapsule } from '../utils/formatters.js';
import type { CalendarEvent, Goal, LifeSectionId, MoodEntry, Note, UserData } from '../types/loom.d.ts';

export type LocalSearchResultKind = 'note' | 'mood' | 'event' | 'goal';

export interface LocalSearchResult {
  id: string;
  kind: LocalSearchResultKind;
  title: string;
  snippet: string;
  date?: string;
  section?: LifeSectionId;
  meta: string;
  score: number;
  targetTab: 'calendar' | 'journal' | 'insights' | 'goals';
}

const SECTION_ALIASES: Record<string, LifeSectionId> = {
  work: 'Work',
  arbete: 'Work',
  jobb: 'Work',
  health: 'Health',
  halsa: 'Health',
  hälsa: 'Health',
  traning: 'Health',
  träning: 'Health',
  activities: 'Activities',
  aktiviteter: 'Activities',
  social: 'Activities',
  hobbies: 'Hobbies',
  hobby: 'Hobbies',
  hobbyer: 'Hobbies',
  production: 'Production',
  produktion: 'Production',
  design: 'Production',
  code: 'Production',
};

function normalizeText(value: unknown): string {
  return String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function buildSnippet(text: string, tokens: string[], maxLen = 90): string {
  const clean = String(text || '').replace(/[#*_>`-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  const lower = clean.toLowerCase();
  const firstMatch = tokens
    .map((tok) => lower.indexOf(tok.replace(/^#/, '')))
    .filter((idx) => idx >= 0)
    .sort((a, b) => a - b)[0];

  if (firstMatch === undefined || firstMatch < 24) {
    return `${clean.slice(0, maxLen).trim()}…`;
  }
  const start = Math.max(0, firstMatch - 24);
  const end = Math.min(clean.length, start + maxLen);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < clean.length ? '…' : '';
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

function scoreMatch(
  tokens: string[],
  tagFilter: LifeSectionId | null,
  rawTagWords: string[],
  fields: {
    title: string;
    body: string;
    tags: string[];
    section?: string;
    date?: string;
  }
): number {
  const normTitle = normalizeText(fields.title);
  const normBody = normalizeText(fields.body);
  const normSection = normalizeText(fields.section);
  const normDate = normalizeText(fields.date);
  const normTags = fields.tags.map((t) => normalizeText(t));

  if (tagFilter && fields.section !== tagFilter) {
    const tagHit = rawTagWords.some((tw) => normTags.some((nt) => nt.includes(tw)));
    if (!tagHit) return 0;
  }

  let score = 0;
  for (const tok of tokens) {
    const bare = tok.replace(/^#/, '');
    if (!bare) continue;

    if (tok.startsWith('#')) {
      const mapped = SECTION_ALIASES[bare];
      if (mapped && fields.section === mapped) {
        score += 35;
      } else if (normTags.some((nt) => nt.includes(bare)) || normSection.includes(bare)) {
        score += 30;
      } else if (normTitle.includes(bare) || normBody.includes(bare)) {
        score += 12;
      } else {
        return 0;
      }
      continue;
    }

    if (normTitle === bare) score += 60;
    else if (normTitle.startsWith(bare)) score += 40;
    else if (normTitle.includes(bare)) score += 28;
    else if (normTags.some((nt) => nt.includes(bare))) score += 22;
    else if (normSection.includes(bare)) score += 16;
    else if (normDate.includes(bare)) score += 14;
    else if (normBody.includes(bare)) score += 10;
    else return 0;
  }

  return score;
}

/**
 * Deterministic, zero-dependency local full-text search across notes, mood notes,
 * calendar events, and goals. Supports multi-term AND matching and `#LifeArea` tags.
 * Strictly excludes archived notes and sealed future-self time capsules.
 */
export function searchLocalWorkspace(
  userData: Partial<UserData> | null | undefined,
  rawQuery: string,
  limit = 12
): LocalSearchResult[] {
  const query = normalizeText(rawQuery);
  if (!query || !userData) return [];

  const tokens = query.split(' ').filter(Boolean);
  if (tokens.length === 0) return [];

  const rawTagWords = tokens.filter((t) => t.startsWith('#')).map((t) => t.slice(1)).filter(Boolean);
  const tagFilter = rawTagWords.map((w) => SECTION_ALIASES[w]).find(Boolean) || null;

  const results: LocalSearchResult[] = [];

  // 1. Journal notes (exclude archived & sealed future-self capsules)
  const notes = (Array.isArray(userData.notes) ? userData.notes : []) as Array<
    Note & { archived?: boolean }
  >;
  for (const n of notes) {
    if (!n || n.archived || isSealedCapsule(n)) continue;
    const score = scoreMatch(tokens, tagFilter, rawTagWords, {
      title: n.title || '',
      body: n.content || '',
      tags: Array.isArray(n.tags) ? n.tags : [],
      section: n.section,
      date: n.date,
    });
    if (score > 0) {
      results.push({
        id: `note-${n.id}`,
        kind: 'note',
        title: n.title || n.date || 'Note',
        snippet: buildSnippet(n.content || '', tokens),
        date: n.date,
        section: n.section,
        meta: n.date || n.section || '',
        score: score + 2,
        targetTab: 'journal',
      });
    }
  }

  // 2. Historical mood notes & activity tags
  const moods = (Array.isArray(userData.moods) ? userData.moods : []) as MoodEntry[];
  for (const m of moods) {
    if (!m) continue;
    const noteText = m.note || '';
    const activities = Array.isArray(m.activities) ? m.activities : [];
    const hasContent = Boolean(noteText.trim() || activities.length > 0);
    if (!hasContent) continue;

    const score = scoreMatch(tokens, tagFilter, rawTagWords, {
      title: `${m.date || ''} ${m.slot || ''} ${m.score}/5`,
      body: noteText,
      tags: activities,
      section: undefined,
      date: m.date,
    });
    if (score > 0) {
      results.push({
        id: `mood-${m.id}`,
        kind: 'mood',
        title: noteText ? buildSnippet(noteText, tokens, 54) : `${m.date} · ${m.score}/5`,
        snippet: activities.length > 0 ? activities.map((a) => `#${a}`).join(' ') : '',
        date: m.date,
        meta: `${m.date} · ${m.score}/5`,
        score,
        targetTab: 'insights',
      });
    }
  }

  // 3. Calendar events
  const events = (Array.isArray(userData.events) ? userData.events : []) as CalendarEvent[];
  for (const ev of events) {
    if (!ev) continue;
    const score = scoreMatch(tokens, tagFilter, rawTagWords, {
      title: ev.title || '',
      body: ev.description || '',
      tags: ev.energy ? [ev.energy] : [],
      section: ev.section,
      date: ev.date,
    });
    if (score > 0) {
      results.push({
        id: `ev-${ev.id}`,
        kind: 'event',
        title: ev.title || ev.date,
        snippet: buildSnippet(ev.description || '', tokens),
        date: ev.date,
        section: ev.section,
        meta: ev.date || '',
        score: score + 1,
        targetTab: 'calendar',
      });
    }
  }

  // 4. Goals
  const goals = (Array.isArray(userData.goals) ? userData.goals : []) as Goal[];
  for (const g of goals) {
    if (!g) continue;
    const score = scoreMatch(tokens, tagFilter, rawTagWords, {
      title: g.title || '',
      body: g.notes || '',
      tags: g.period ? [g.period] : [],
      section: g.section,
      date: g.targetDate,
    });
    if (score > 0) {
      results.push({
        id: `goal-${g.id}`,
        kind: 'goal',
        title: g.title,
        snippet: buildSnippet(g.notes || '', tokens),
        date: g.targetDate,
        section: g.section,
        meta: `${g.progress ?? 0}%`,
        score,
        targetTab: 'goals',
      });
    }
  }

  return results
    .sort((a, b) => b.score - a.score || (b.date || '').localeCompare(a.date || ''))
    .slice(0, limit);
}

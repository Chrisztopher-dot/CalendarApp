import { idbGet, idbSet, idbDelete } from './idbStorage.js';
import { getLanguageInfo } from '../i18n/languages.js';
import { ACTIVITY_TAGS } from '../data/moodConstants.js';
import {
  DEFAULT_CONTEXT_SCOPES,
  buildAssistantContext,
  estimateContextTokens,
  type AssistantContext,
  type EventSummary,
} from './contextBuilder.ts';
import type {
  AIConfig,
  AIProviderId,
  AssistantActionType,
  AssistantAdapter,
  AssistantResponse,
  EnergyTag,
  LifeSectionId,
  MoodSlot,
  ProposedAssistantAction,
  TranslatorFn,
  ValidateProposedActionsOptions,
} from '../types/loom.d.ts';

export { DEFAULT_CONTEXT_SCOPES, buildAssistantContext, estimateContextTokens };

/**
 * Loom Assistant — Provider/Adapter Pattern with BYOK & Zero-Cost Local Demo Fallback.
 *
 * Security & Privacy guarantees:
 * 1. API keys are stored strictly in a dedicated IndexedDB record (`loom_ai_config`),
 *    NEVER in localStorage, NEVER in JSON/gzip/encrypted backups, NEVER sent to `.ics` proxy,
 *    and NEVER logged.
 * 2. When no API key is configured (default), prompts never leave the browser:
 *    responses are generated deterministically on-device over opted-in context only.
 * 3. Every proposed action from any adapter passes through strict schema validation
 *    and requires explicit Human-in-the-Loop confirmation before mutating IndexedDB.
 */

export const AI_CONFIG_IDB_KEY = 'loom_ai_config';

export const ALLOWED_ACTION_TYPES: ReadonlySet<AssistantActionType> = new Set<AssistantActionType>([
  'create_event',
  'create_journal_note',
  'log_mood',
  'start_pomodoro',
  'reschedule_event',
  'open_ritual',
  'open_weekly_review',
]);

const VALID_SECTIONS: ReadonlySet<LifeSectionId> = new Set<LifeSectionId>([
  'Work',
  'Health',
  'Activities',
  'Hobbies',
  'Production',
]);
const VALID_ENERGY: ReadonlySet<EnergyTag> = new Set<EnergyTag>([
  'draining',
  'neutral',
  'energizing',
]);
const VALID_SLOTS: ReadonlySet<MoodSlot> = new Set<MoodSlot>(['morning', 'afternoon', 'evening']);
const VALID_ACTIVITIES: ReadonlySet<string> = new Set<string>(
  (ACTIVITY_TAGS as Array<{ id: string }>).map((tag) => tag.id)
);
const DANGEROUS_KEYS: ReadonlySet<string> = new Set<string>(['__proto__', 'constructor', 'prototype']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MAX_PROPOSED_ACTIONS = 5;

export const DEFAULT_AI_CONFIG: AIConfig = {
  provider: 'local', // 'local' | 'gemini' | 'openai'
  apiKey: '',
  endpoint: 'https://api.openai.com/v1/chat/completions',
  model: '',
};

interface RescheduleCandidate {
  event: EventSummary;
  toDate: string;
}

interface RawParsedResponse {
  text?: unknown;
  proposedActions?: unknown;
}

interface GeminiResponseJson {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

interface OpenAIResponseJson {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

type SafeTrFn = (
  key: string,
  vars: Record<string, string | number | null | undefined> | null | undefined,
  fallback: string
) => string;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isProviderId(value: unknown): value is AIProviderId {
  return value === 'local' || value === 'gemini' || value === 'openai';
}

function isLifeSection(value: unknown): value is LifeSectionId {
  return typeof value === 'string' && VALID_SECTIONS.has(value as LifeSectionId);
}

function isEnergyTag(value: unknown): value is EnergyTag {
  return typeof value === 'string' && VALID_ENERGY.has(value as EnergyTag);
}

function isMoodSlot(value: unknown): value is MoodSlot {
  return typeof value === 'string' && VALID_SLOTS.has(value as MoodSlot);
}

function isMoodScore(value: unknown): value is 1 | 2 | 3 | 4 | 5 {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5;
}

export function isValidAiEndpoint(rawUrl: unknown): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:') return true;
    // Allow plain HTTP solely for local developer models (Ollama / LM Studio)
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function isValidIsoDate(str: unknown): str is string {
  if (typeof str !== 'string' || !ISO_DATE_RE.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidTimeStr(str: unknown): str is string {
  return typeof str === 'string' && TIME_HHMM_RE.test(str);
}

function hasDangerousOwnKey(obj: object | null | undefined): boolean {
  if (!obj || typeof obj !== 'object') return false;
  for (const key of Object.getOwnPropertyNames(obj)) {
    if (DANGEROUS_KEYS.has(key)) return true;
  }
  return false;
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function getSlotFromTime(hhmm = '09:00'): MoodSlot {
  const hour = Number(String(hhmm).split(':')[0]);
  if (!Number.isFinite(hour) || hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

export async function loadAiConfig(): Promise<AIConfig> {
  const stored: unknown = await idbGet(AI_CONFIG_IDB_KEY);
  if (!isRecord(stored)) {
    return { ...DEFAULT_AI_CONFIG };
  }
  return {
    provider: isProviderId(stored.provider) ? stored.provider : 'local',
    apiKey: typeof stored.apiKey === 'string' ? stored.apiKey : '',
    endpoint:
      typeof stored.endpoint === 'string' && stored.endpoint.trim()
        ? stored.endpoint.trim()
        : DEFAULT_AI_CONFIG.endpoint,
    model: typeof stored.model === 'string' ? stored.model.trim() : '',
  };
}

export async function saveAiConfig(config?: Partial<AIConfig> | null): Promise<AIConfig> {
  const clean: AIConfig = {
    provider: isProviderId(config?.provider) ? config.provider : 'local',
    apiKey: typeof config?.apiKey === 'string' ? config.apiKey.trim() : '',
    endpoint:
      typeof config?.endpoint === 'string' && config.endpoint.trim()
        ? config.endpoint.trim()
        : DEFAULT_AI_CONFIG.endpoint,
    model: typeof config?.model === 'string' ? config.model.trim() : '',
  };
  await idbSet(AI_CONFIG_IDB_KEY, clean);
  return clean;
}

export async function clearAiConfig(): Promise<AIConfig> {
  await idbDelete(AI_CONFIG_IDB_KEY);
  return { ...DEFAULT_AI_CONFIG };
}

/**
 * Strict schema validator for proposed AI write/navigation actions.
 * Rejects malformed payloads, invalid dates/times, unknown IDs, disallowed enums,
 * and prototype-pollution keys so AI output can never corrupt IndexedDB.
 */
export function validateProposedActions(
  actions: unknown,
  options: ValidateProposedActionsOptions = {}
): ProposedAssistantAction[] {
  if (!Array.isArray(actions)) return [];
  const todayStr = isValidIsoDate(options.todayStr) ? options.todayStr : null;
  const knownEventIds = options.knownEventIds instanceof Set ? options.knownEventIds : null;

  const clean: ProposedAssistantAction[] = [];
  for (let idx = 0; idx < actions.length; idx += 1) {
    const raw: unknown = actions[idx];
    if (!isRecord(raw)) continue;
    if (hasDangerousOwnKey(raw)) continue;

    // Normalize legacy `save_journal` alias to canonical `create_journal_note`
    const normalizedType = raw.type === 'save_journal' ? 'create_journal_note' : raw.type;
    if (
      typeof normalizedType !== 'string' ||
      !ALLOWED_ACTION_TYPES.has(normalizedType as AssistantActionType)
    ) {
      continue;
    }
    const type = normalizedType as AssistantActionType;

    const rawPayload = raw.payload;
    if (rawPayload !== undefined && !isRecord(rawPayload)) {
      continue;
    }
    const p: Record<string, unknown> = rawPayload || {};
    if (hasDangerousOwnKey(p)) continue;

    const label = cleanStr(raw.label, 72) || type;
    const id = cleanStr(raw.id, 64) || `act-${idx}-${type}`;

    if (type === 'create_event') {
      const title = cleanStr(p.title, 120);
      if (!title) continue;
      const dateVal = p.date !== undefined ? p.date : todayStr;
      if (!isValidIsoDate(dateVal)) continue;

      const startTimeVal = p.startTime !== undefined ? p.startTime : '11:00';
      const endTimeVal = p.endTime !== undefined ? p.endTime : '11:45';
      if (!isValidTimeStr(startTimeVal) || !isValidTimeStr(endTimeVal)) continue;
      if (endTimeVal < startTimeVal) continue;

      const section: LifeSectionId = isLifeSection(p.section) ? p.section : 'Work';
      const energy: EnergyTag = isEnergyTag(p.energy) ? p.energy : 'neutral';
      const description = cleanStr(p.description, 400);

      clean.push({
        id,
        type,
        label,
        payload: {
          title,
          date: dateVal,
          startTime: startTimeVal,
          endTime: endTimeVal,
          section,
          energy,
          ...(description ? { description } : {}),
        },
      });
    } else if (type === 'create_journal_note') {
      const content = cleanStr(p.content, 4000);
      if (!content) continue;
      const title =
        cleanStr(p.title, 120) ||
        (todayStr ? `Loom Assistant (${todayStr})` : 'Loom Assistant Note');
      const dateVal = p.date !== undefined ? p.date : todayStr;
      if (!isValidIsoDate(dateVal)) continue;
      const section: LifeSectionId = isLifeSection(p.section) ? p.section : 'Work';

      clean.push({
        id,
        type,
        label,
        payload: { title, date: dateVal, section, content },
      });
    } else if (type === 'log_mood') {
      const score = p.score;
      if (!isMoodScore(score)) continue;
      const slot = isMoodSlot(p.slot) ? p.slot : null;
      if (!slot) continue;
      const dateVal = p.date !== undefined ? p.date : todayStr;
      if (!isValidIsoDate(dateVal)) continue;
      const activities = Array.isArray(p.activities)
        ? p.activities
            .filter((a): a is string => typeof a === 'string' && VALID_ACTIVITIES.has(a))
            .slice(0, 6)
        : [];
      const note = cleanStr(p.note, 400);

      clean.push({
        id,
        type,
        label,
        payload: {
          date: dateVal,
          slot,
          score,
          activities,
          ...(note ? { note } : {}),
        },
      });
    } else if (type === 'start_pomodoro') {
      const title = cleanStr(p.title, 120) || 'Focus Session';
      const section: LifeSectionId = isLifeSection(p.section) ? p.section : 'Work';
      let durationMinutes = 25;
      if (p.durationMinutes !== undefined) {
        if (typeof p.durationMinutes !== 'number' || !Number.isFinite(p.durationMinutes)) continue;
        durationMinutes = Math.max(5, Math.min(90, Math.round(p.durationMinutes)));
      }
      clean.push({
        id,
        type,
        label,
        payload: { title, section, durationMinutes },
      });
    } else if (type === 'reschedule_event') {
      const eventId = cleanStr(p.eventId, 120);
      if (!eventId) continue;
      if (knownEventIds && !knownEventIds.has(eventId)) continue;
      const toDate = p.toDate;
      if (!isValidIsoDate(toDate)) continue;
      const fromDate = p.fromDate;
      if (fromDate !== undefined && !isValidIsoDate(fromDate)) continue;
      if (fromDate && fromDate === toDate) continue;
      const eventTitle = cleanStr(p.eventTitle, 120);
      const reason = cleanStr(p.reason, 240);

      clean.push({
        id,
        type,
        label,
        payload: {
          eventId,
          ...(eventTitle ? { eventTitle } : {}),
          ...(fromDate ? { fromDate } : {}),
          toDate,
          ...(reason ? { reason } : {}),
        },
      });
    } else if (type === 'open_ritual') {
      const mode: 'morning' | 'evening' = p.mode === 'evening' ? 'evening' : 'morning';
      clean.push({ id, type, label, payload: { mode } });
    } else if (type === 'open_weekly_review') {
      clean.push({ id, type, label, payload: {} });
    }

    if (clean.length >= MAX_PROPOSED_ACTIONS) break;
  }

  return clean;
}

// Backward-compatible alias
export const sanitizeAssistantActions = validateProposedActions;

function collectKnownEventIds(context?: Partial<AssistantContext> | null): Set<string> | null {
  const ids = new Set<string>();
  const list: EventSummary[] = [
    ...(context?.calendar?.todayEvents || []),
    ...(context?.calendar?.upcomingEvents || []),
  ];
  for (const ev of list) {
    if (ev?.id && !ev.isRecurring) {
      ids.add(ev.id);
    }
  }
  return ids.size > 0 ? ids : null;
}

function findRescheduleCandidate(
  context?: Partial<AssistantContext> | null
): RescheduleCandidate | null {
  const eh = context?.energyAndHabits;
  const cal = context?.calendar;
  if (!eh || !cal) return null;

  const lightestDay = eh.weeklyBudget?.lightestDay;
  if (!lightestDay) return null;

  // Prefer a non-recurring draining event from today when today is overloaded
  if (eh.todayBudget?.isOverloaded) {
    const ev = (cal.todayEvents || []).find(
      (e) => e.energy === 'draining' && !e.isRecurring && e.id && e.date && e.date !== lightestDay
    );
    if (ev) {
      return { event: ev, toDate: lightestDay };
    }
  }

  // Otherwise check any overloaded upcoming day inside the calendar window
  const overloadedSet = new Set(eh.weeklyBudget?.overloadedDays || []);
  if (overloadedSet.size > 0) {
    const ev = (cal.upcomingEvents || []).find(
      (e) =>
        overloadedSet.has(e.date) &&
        e.energy === 'draining' &&
        !e.isRecurring &&
        e.id &&
        e.date !== lightestDay
    );
    if (ev) {
      return { event: ev, toDate: lightestDay };
    }
  }

  return null;
}

function trHelper(t: TranslatorFn | null): SafeTrFn {
  return (key, vars, fallback) => {
    if (typeof t === 'function') {
      const val = t(key, vars);
      if (val && val !== key) return val;
    }
    return fallback;
  };
}

/**
 * Safely parse structured JSON `{ text, proposedActions }` emitted by BYOK models,
 * falling back cleanly to plain Markdown text when the model responds without JSON.
 */
export function parseAssistantResponse(
  rawText: unknown,
  context?: Partial<AssistantContext> | null,
  lang = 'en',
  t: TranslatorFn | null = null,
  knownEventIds: Set<string> | null = null
): { text: string; proposedActions: ProposedAssistantAction[] } {
  const tr = trHelper(t);
  const isSv = lang === 'sv';
  const trimmed = String(rawText || '').trim();
  const fallbackText = tr(
    'assistantExtra.noReply',
    null,
    isSv ? 'Inget svar mottogs.' : 'No response received.'
  );

  if (!trimmed) {
    return { text: fallbackText, proposedActions: [] };
  }

  let candidate: RawParsedResponse | null = null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try {
      const parsed: unknown = JSON.parse(fenced[1].trim());
      candidate = isRecord(parsed) ? (parsed as RawParsedResponse) : null;
    } catch {
      candidate = null;
    }
  } else if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      candidate = isRecord(parsed) ? (parsed as RawParsedResponse) : null;
    } catch {
      candidate = null;
    }
  }

  if (candidate && typeof candidate.text === 'string') {
    const proposedActions = validateProposedActions(candidate.proposedActions, {
      todayStr: context?.date,
      knownEventIds: knownEventIds || collectKnownEventIds(context),
    });
    return {
      text: candidate.text.trim() || fallbackText,
      proposedActions,
    };
  }

  // Plain Markdown fallback with safe confirmation cards
  const defaultActions = validateProposedActions(
    [
      {
        type: 'create_journal_note',
        label: tr('assistantExtra.actSaveJournal', null, isSv ? 'Spara i dagboken' : 'Save to Journal'),
        payload: {
          title: `Loom Assistant (${context?.date || ''})`.trim(),
          date: context?.date,
          section: 'Work',
          content: trimmed,
        },
      },
      {
        type: 'start_pomodoro',
        label: tr(
          'assistantExtra.actStartPomodoro',
          null,
          isSv ? 'Starta 25m Pomodoro' : 'Start 25m Pomodoro'
        ),
        payload: { title: 'Focus Session', section: 'Work', durationMinutes: 25 },
      },
    ],
    { todayStr: context?.date }
  );

  return { text: trimmed, proposedActions: defaultActions };
}

/**
 * Deterministic Local Demo / On-Device Fallback Adapter (Zero Cost, Zero Network).
 */
export function createLocalMockAdapter(): AssistantAdapter {
  return {
    id: 'local',
    isMock: true,
    async respond(
      prompt: string,
      rawContext: unknown,
      lang = 'en',
      t: TranslatorFn | null = null
    ): Promise<AssistantResponse> {
      const context: Partial<AssistantContext> = isRecord(rawContext)
        ? (rawContext as Partial<AssistantContext>)
        : {};
      const includedScopes = Array.isArray(context.includedScopes) ? context.includedScopes : [];
      const q = String(prompt || '').toLowerCase();
      const isSv = lang === 'sv';
      const tr = trHelper(t);
      const lines: string[] = [];
      const rawActions: Array<Record<string, unknown>> = [];
      const currentSlot = getSlotFromTime(context?.time);
      const knownEventIds = collectKnownEventIds(context);

      const wantsWeeklySummary =
        /summar.*week|weekly.*review|week.*summary|sammanfatt.*veck|veckoreflekt|wochenrück|resum.*seman|résum.*semain|ukeoppsumm|ugeopsumm|viikkokatsaus|viikko.*yhteenveto/i.test(
          q
        );
      const wantsMood =
        /mood|correlat|insight|pattern|feel|check-?in|boost|humör|mönster|insikt|känsl|stimmung|ánimo|humeur|humør|mieliala/i.test(
          q
        );
      const wantsEnergy =
        /energ|load|overload|tired|break|resched|move|plan.*day|dag.*energi|paus|trött|kapacitet|belast|ermüd|carga|épuis|sliten|kuormit|flytta|planera/i.test(
          q
        );
      const wantsFocus =
        /focus|pomodoro|goal|time for|find time|mål|fokus|priorit|enfoque|objectif|tavoite|ziel/i.test(
          q
        );
      const wantsReview = /ritual|brief|shutdown|morgon|kväll|morning|evening/i.test(q);

      if (wantsReview) {
        lines.push(
          tr(
            'assistantExtra.replyRituals',
            null,
            isSv
              ? 'Här är dina snabbvägar för daglig och veckovis reflektion — allt beräknas lokalt på din enhet.'
              : 'Here are your reflection rituals — computed strictly on-device from your IndexedDB data.'
          )
        );
        rawActions.push(
          {
            type: 'open_ritual',
            label: tr('assistantExtra.actOpenMorning', null, isSv ? 'Öppna Morgonbrief' : 'Open Morning Brief'),
            payload: { mode: 'morning' },
          },
          {
            type: 'open_weekly_review',
            label: tr('assistantExtra.actStartReview', null, isSv ? 'Starta Veckoreflektion' : 'Start Weekly Review'),
            payload: {},
          }
        );
      } else if (wantsWeeklySummary) {
        lines.push(
          tr(
            'assistantExtra.replyWeekSummaryTitle',
            { date: context.date },
            isSv ? `### Veckosammanfattning (${context.date})` : `### Weekly Summary (${context.date})`
          )
        );
        if (context.calendar) {
          const totalEvs =
            (context.calendar.todayEvents?.length || 0) +
            (context.calendar.upcomingEvents?.length || 0);
          lines.push(
            tr(
              'assistantExtra.replyWeekCal',
              { count: totalEvs },
              isSv
                ? `- **Kalender:** ${totalEvs} händelser idag och närmaste 6 dagarna.`
                : `- **Calendar:** ${totalEvs} events across today and the next 6 days.`
            )
          );
        }
        if (context.energyAndHabits) {
          const wb = context.energyAndHabits.weeklyBudget;
          const eh = context.energyAndHabits;
          lines.push(
            tr(
              'assistantExtra.replyWeekEnergy',
              {
                draining: wb.drainingHours,
                energizing: wb.energizingHours,
                done: eh.habitsCompletedToday,
                total: eh.habitsTotal,
              },
              isSv
                ? `- **Energi & vanor:** ${wb.drainingHours}h krävande / ${wb.energizingHours}h energigivande · ${eh.habitsCompletedToday}/${eh.habitsTotal} vanor klara idag.`
                : `- **Energy & habits:** ${wb.drainingHours}h draining / ${wb.energizingHours}h energizing · ${eh.habitsCompletedToday}/${eh.habitsTotal} habits done today.`
            )
          );
        }
        if (context.mood) {
          lines.push(
            tr(
              'assistantExtra.replyBriefMood',
              { avg: context.mood.averageScore ?? '—', extra: '' },
              isSv
                ? `- **Humör:** snitt ${context.mood.averageScore ?? '—'}/5.`
                : `- **Mood:** avg ${context.mood.averageScore ?? '—'}/5.`
            )
          );
        }
        if (context.goals) {
          lines.push(
            tr(
              'assistantExtra.replyBriefGoals',
              { count: context.goals.activeCount, extra: '' },
              isSv
                ? `- **Aktiva mål:** ${context.goals.activeCount} st.`
                : `- **Active goals:** ${context.goals.activeCount}.`
            )
          );
        }
        if (context.journal) {
          lines.push(
            tr(
              'assistantExtra.replyWeekJournal',
              { count: context.journal.recentCount },
              isSv
                ? `- **Dagbok:** ${context.journal.recentCount} olåsta anteckningar.`
                : `- **Journal:** ${context.journal.recentCount} unlocked entries available.`
            )
          );
        }
        if (includedScopes.length === 0) {
          lines.push(
            tr(
              'assistantExtra.replyNoScopes',
              null,
              isSv
                ? '_Inga datakällor är valda ovan — slå på minst en växlare för personliga insikter._'
                : '_No context scopes are enabled above — toggle one on for tailored on-device insights._'
            )
          );
        }

        rawActions.push(
          {
            type: 'create_journal_note',
            label: tr('assistantExtra.actSaveJournal', null, isSv ? 'Spara i dagboken' : 'Save to Journal'),
            payload: {
              title: tr(
                'assistantExtra.actWeekSummaryTitle',
                { date: context.date },
                isSv
                  ? `Veckosammanfattning (${context.date})`
                  : `Weekly Summary (${context.date})`
              ),
              date: context.date,
              section: 'Work',
              content: lines.join('\n'),
            },
          },
          {
            type: 'open_weekly_review',
            label: tr('assistantExtra.actStartReview', null, isSv ? 'Starta Veckoreflektion' : 'Start Weekly Review'),
            payload: {},
          }
        );
      } else if (wantsMood) {
        if (context.mood) {
          const avg = context.mood.averageScore;
          const avgLabel = avg !== null ? `${avg}/5` : '—';
          lines.push(
            tr(
              'assistantExtra.replyMoodAvg',
              { count: context.mood.recentLogCount, avg: avgLabel },
              isSv
                ? `Ditt snitthumör över de senaste ${context.mood.recentLogCount} registreringarna är **${avgLabel}**.`
                : `Your recent average mood across ${context.mood.recentLogCount} check-ins is **${avgLabel}**.`
            )
          );
          if (context.mood.topInsights.length > 0) {
            lines.push('');
            context.mood.topInsights.forEach((ins) => {
              const title =
                ins.titleKey && typeof t === 'function'
                  ? t(ins.titleKey, ins.params)
                  : isSv
                    ? ins.titleSv
                    : ins.titleEn;
              const detail =
                ins.detailKey && typeof t === 'function'
                  ? t(ins.detailKey, ins.params)
                  : isSv
                    ? ins.detailSv
                    : ins.detailEn;
              lines.push(`- **${title}** — ${detail}`);
            });
          }
          const suggestedScore = avg !== null ? Math.max(1, Math.min(5, Math.round(avg))) : 4;
          rawActions.push(
            {
              type: 'log_mood',
              label: tr('assistantExtra.actLogMood', null, isSv ? 'Logga humörcheck-in' : 'Log Mood Check-in'),
              payload: {
                date: context.date,
                slot: currentSlot,
                score: suggestedScore,
                activities: [],
                note: tr(
                  'assistantExtra.moodNoteDefault',
                  null,
                  isSv ? 'Check-in via Loom Assistant' : 'Check-in via Loom Assistant'
                ),
              },
            },
            {
              type: 'create_journal_note',
              label: tr(
                'assistantExtra.actSaveInsights',
                null,
                isSv ? 'Spara insikter i dagboken' : 'Save Insights to Journal'
              ),
              payload: {
                title: tr(
                  'assistantExtra.actInsightsTitle',
                  { date: context.date },
                  isSv ? `Humörinsikter (${context.date})` : `Mood Insights (${context.date})`
                ),
                date: context.date,
                section: 'Health',
                content: lines.join('\n'),
              },
            }
          );
        } else {
          lines.push(
            tr(
              'assistantExtra.replyEnableMood',
              null,
              isSv
                ? 'Aktivera **Humörtrender & insikter** ovan för att se korrelationer. Du kan ändå registrera en snabb check-in direkt:'
                : 'Toggle **Mood Trends & Correlation Insights** on above to see patterns. You can still log a quick check-in now:'
            )
          );
          rawActions.push({
            type: 'log_mood',
            label: tr('assistantExtra.actLogMood', null, isSv ? 'Logga humörcheck-in' : 'Log Mood Check-in'),
            payload: {
              date: context.date,
              slot: currentSlot,
              score: 4,
              activities: [],
              note: '',
            },
          });
        }
      } else if (wantsEnergy) {
        const eh = context.energyAndHabits;
        const candidate = findRescheduleCandidate(context);
        if (eh?.todayBudget?.isOverloaded || eh?.weeklyBudget?.isOverloaded) {
          if (eh.todayBudget.isOverloaded) {
            lines.push(
              tr(
                'assistantExtra.replyEnergyOver',
                { hours: eh.todayBudget.drainingHours, capacity: eh.capacityHours },
                isSv
                  ? `⚠️ Dagens schema har **${eh.todayBudget.drainingHours}h** krävande händelser (över din kapacitet på ${eh.capacityHours}h).`
                  : `⚠️ Today carries **${eh.todayBudget.drainingHours}h** of draining load (over your ${eh.capacityHours}h capacity).`
              )
            );
          } else if (eh.weeklyBudget.overloadedDays.length > 0) {
            lines.push(
              tr(
                'assistantExtra.replyWeekOverload',
                { days: eh.weeklyBudget.overloadedDays.join(', ') },
                isSv
                  ? `⚠️ Veckan har överbelastade dagar: **${eh.weeklyBudget.overloadedDays.join(', ')}**.`
                  : `⚠️ Your week has overloaded day(s): **${eh.weeklyBudget.overloadedDays.join(', ')}**.`
              )
            );
          } else {
            lines.push(
              tr(
                'assistantExtra.replyEnergyOver',
                { hours: eh.weeklyBudget.drainingHours, capacity: eh.capacityHours * 5 },
                isSv
                  ? `⚠️ Veckan har **${eh.weeklyBudget.drainingHours}h** krävande händelser (över veckokapaciteten på ${eh.capacityHours * 5}h).`
                  : `⚠️ Your week carries **${eh.weeklyBudget.drainingHours}h** of draining load (over your ${eh.capacityHours * 5}h weekly capacity).`
              )
            );
          }
          if (candidate) {
            lines.push(
              tr(
                'assistantExtra.replySuggestReschedule',
                { title: candidate.event.title, from: candidate.event.date, to: candidate.toDate },
                isSv
                  ? `Förslag: flytta **${candidate.event.title}** från ${candidate.event.date} till den lättare dagen **${candidate.toDate}**.`
                  : `Suggestion: reschedule **${candidate.event.title}** from ${candidate.event.date} to lighter day **${candidate.toDate}**.`
              )
            );
            rawActions.push({
              type: 'reschedule_event',
              label: tr(
                'assistantExtra.actReschedule',
                null,
                isSv ? 'Flytta till lättare dag' : 'Reschedule to Lighter Day'
              ),
              payload: {
                eventId: candidate.event.id,
                eventTitle: candidate.event.title,
                fromDate: candidate.event.date,
                toDate: candidate.toDate,
                reason: tr(
                  'assistantExtra.rescheduleReason',
                  null,
                  isSv ? 'Balanserar energibudgeten' : 'Balances daily energy budget'
                ),
              },
            });
          }
        } else if (eh) {
          lines.push(
            tr(
              'assistantExtra.replyEnergyOk',
              {
                draining: eh.todayBudget.drainingHours,
                capacity: eh.capacityHours,
                energizing: eh.todayBudget.energizingHours,
              },
              isSv
                ? `Din energibudget idag ser balanserad ut: **${eh.todayBudget.drainingHours}h / ${eh.capacityHours}h** krävande och **${eh.todayBudget.energizingHours}h** energigivande.`
                : `Your energy budget today looks sustainable: **${eh.todayBudget.drainingHours}h / ${eh.capacityHours}h** draining load and **${eh.todayBudget.energizingHours}h** energizing recovery.`
            )
          );
        } else {
          lines.push(
            tr(
              'assistantExtra.replyEnableEnergy',
              null,
              isSv
                ? 'Aktivera **Energibudget & vanor** ovan för en detaljerad kapacitetsanalys.'
                : 'Enable **Energy Budget & Habits** above for a detailed capacity breakdown.'
            )
          );
        }

        rawActions.push(
          {
            type: 'create_event',
            label: tr(
              'assistantExtra.actRecoveryWalk',
              null,
              isSv ? 'Lägg in 20 min återhämtning' : 'Schedule 20m Recovery Walk'
            ),
            payload: {
              title: tr(
                'assistantExtra.actRecoveryTitle',
                null,
                isSv ? 'Återhämtningspromenad' : 'Recovery Walk'
              ),
              date: context.date,
              startTime: '15:30',
              endTime: '15:50',
              section: 'Health',
              energy: 'energizing',
            },
          },
          {
            type: 'start_pomodoro',
            label: tr(
              'assistantExtra.actStartPomodoro',
              null,
              isSv ? 'Starta 25m Pomodoro' : 'Start 25m Pomodoro'
            ),
            payload: {
              title: tr(
                'assistantExtra.focusBlock',
                null,
                isSv ? 'Fokuspass' : 'Deep Work Session'
              ),
              section: 'Work',
              durationMinutes: 25,
            },
          }
        );
      } else if (wantsFocus) {
        const topGoal = context.goals?.activeGoals?.[0];
        if (topGoal) {
          lines.push(
            tr(
              'assistantExtra.replyFocusGoal',
              { title: topGoal.title, progress: topGoal.progress },
              isSv
                ? `Ditt närmaste fokusmål just nu är **${topGoal.title}** (${topGoal.progress}% klart). Ett 25-minuters Pomodoro-pass ger fart utan att belasta energibudgeten.`
                : `Your top active goal is **${topGoal.title}** (${topGoal.progress}% complete). A single 25-minute Pomodoro sprint builds momentum without overloading your day.`
            )
          );
          rawActions.push(
            {
              type: 'start_pomodoro',
              label: tr(
                'assistantExtra.actStartPomodoro',
                null,
                isSv ? 'Starta 25m Pomodoro' : 'Start 25m Pomodoro'
              ),
              payload: { title: topGoal.title, section: topGoal.section, durationMinutes: 25 },
            },
            {
              type: 'create_event',
              label: tr(
                'assistantExtra.actBlockFocus',
                null,
                isSv ? 'Blockera 60 min fokus' : 'Block 60m Focus'
              ),
              payload: {
                title: `🎯 ${topGoal.title}`,
                date: context.date,
                startTime: '09:00',
                endTime: '10:00',
                section: topGoal.section,
                energy: 'neutral',
              },
            }
          );
        } else {
          lines.push(
            tr(
              'assistantExtra.replyNoGoals',
              null,
              isSv
                ? 'Inga aktiva mål delades i kontexten. Aktivera "Aktiva mål & milstolpar" eller skapa ett nytt mål.'
                : 'No active goals are in the shared context. Enable "Active Goals & Milestones" or create one first.'
            )
          );
        }
      } else {
        // Comprehensive daily briefing over opted-in scopes
        lines.push(
          tr(
            'assistantExtra.replyBriefTitle',
            { date: context.date },
            isSv
              ? `### Lokal dagssammanfattning (${context.date})`
              : `### Local Daily Briefing (${context.date})`
          )
        );
        if (context.calendar) {
          const evs = context.calendar.todayEvents;
          const eb = context.energyAndHabits?.todayBudget;
          const flag = eb?.isOverloaded
            ? tr(
                'assistantExtra.replyBriefOverload',
                null,
                isSv ? ' ⚠️ överlast' : ' ⚠️ overloaded'
              )
            : '';
          lines.push(
            tr(
              'assistantExtra.replyBriefCal',
              {
                count: evs.length,
                draining: eb?.drainingHours ?? 0,
                capacity: context.energyAndHabits?.capacityHours ?? 4,
                flag,
              },
              isSv
                ? `- **Kalender:** ${evs.length} händelser idag (${eb?.drainingHours ?? 0}h / ${context.energyAndHabits?.capacityHours ?? 4}h krävande${flag}).`
                : `- **Calendar:** ${evs.length} event${evs.length === 1 ? '' : 's'} today (${eb?.drainingHours ?? 0}h / ${context.energyAndHabits?.capacityHours ?? 4}h draining${flag}).`
            )
          );
        }
        if (context.energyAndHabits) {
          const eh = context.energyAndHabits;
          lines.push(
            tr(
              'assistantExtra.replyBriefHabits',
              { done: eh.habitsCompletedToday, total: eh.habitsTotal },
              isSv
                ? `- **Vanor:** ${eh.habitsCompletedToday}/${eh.habitsTotal} avklarade idag.`
                : `- **Habits:** ${eh.habitsCompletedToday}/${eh.habitsTotal} completed today.`
            )
          );
        }
        if (context.mood) {
          const topIns = context.mood.topInsights[0];
          const topTitle = topIns
            ? topIns.titleKey && typeof t === 'function'
              ? t(topIns.titleKey, topIns.params)
              : isSv
                ? topIns.titleSv
                : topIns.titleEn
            : null;
          const extra = topIns ? ` · ${topTitle} (${topIns.metric})` : '';
          lines.push(
            tr(
              'assistantExtra.replyBriefMood',
              { avg: context.mood.averageScore ?? '—', extra },
              isSv
                ? `- **Humör:** snitt ${context.mood.averageScore ?? '—'}/5${extra}.`
                : `- **Mood:** avg ${context.mood.averageScore ?? '—'}/5${extra}.`
            )
          );
        }
        if (context.goals) {
          const extra = context.goals.activeGoals[0]
            ? tr(
                'assistantExtra.replyBriefTopGoal',
                { title: context.goals.activeGoals[0].title },
                isSv
                  ? ` (främst: *${context.goals.activeGoals[0].title}*)`
                  : ` (top: *${context.goals.activeGoals[0].title}*)`
              )
            : '';
          lines.push(
            tr(
              'assistantExtra.replyBriefGoals',
              { count: context.goals.activeCount, extra },
              isSv
                ? `- **Aktiva mål:** ${context.goals.activeCount} st${extra}.`
                : `- **Active goals:** ${context.goals.activeCount}${extra}.`
            )
          );
        }
        if (context.journal) {
          lines.push(
            tr(
              'assistantExtra.replyWeekJournal',
              { count: context.journal.recentCount },
              isSv
                ? `- **Dagbok:** ${context.journal.recentCount} olåsta anteckningar.`
                : `- **Journal:** ${context.journal.recentCount} unlocked entries available.`
            )
          );
        }
        if (includedScopes.length === 0) {
          lines.push(
            tr(
              'assistantExtra.replyNoScopes',
              null,
              isSv
                ? '_Inga datakällor är valda ovan — slå på minst en växlare för personliga insikter._'
                : '_No context scopes are enabled above — toggle one on for tailored on-device insights._'
            )
          );
        }

        const candidate = findRescheduleCandidate(context);
        if (candidate) {
          rawActions.push({
            type: 'reschedule_event',
            label: tr(
              'assistantExtra.actReschedule',
              null,
              isSv ? 'Flytta till lättare dag' : 'Reschedule to Lighter Day'
            ),
            payload: {
              eventId: candidate.event.id,
              eventTitle: candidate.event.title,
              fromDate: candidate.event.date,
              toDate: candidate.toDate,
              reason: tr(
                'assistantExtra.rescheduleReason',
                null,
                isSv ? 'Balanserar energibudgeten' : 'Balances daily energy budget'
              ),
            },
          });
        }

        rawActions.push(
          {
            type: 'start_pomodoro',
            label: tr(
              'assistantExtra.actStartPomodoro',
              null,
              isSv ? 'Starta 25m Pomodoro' : 'Start 25m Pomodoro'
            ),
            payload: {
              title: context.goals?.activeGoals?.[0]?.title || 'Deep Work',
              section: 'Work',
              durationMinutes: 25,
            },
          },
          {
            type: 'create_event',
            label: tr(
              'assistantExtra.actAddFocus',
              null,
              isSv ? 'Lägg till fokustid' : 'Create Calendar Event'
            ),
            payload: {
              title: tr('assistantExtra.focusBlock', null, isSv ? 'Fokusblock' : 'Focus Block'),
              date: context.date,
              startTime: '11:00',
              endTime: '11:45',
              section: 'Work',
              energy: 'neutral',
            },
          },
          {
            type: 'create_journal_note',
            label: tr(
              'assistantExtra.actSaveJournal',
              null,
              isSv ? 'Spara i dagboken' : 'Save to Journal'
            ),
            payload: {
              title: tr(
                'assistantExtra.actDailyTitle',
                { date: context.date },
                isSv ? `Dagssammanfattning (${context.date})` : `Daily Brief (${context.date})`
              ),
              date: context.date,
              section: 'Work',
              content: lines.join('\n'),
            },
          }
        );
      }

      const proposedActions = validateProposedActions(rawActions, {
        todayStr: context.date,
        knownEventIds,
      });

      return {
        text: lines.join('\n'),
        proposedActions,
        mode: 'local',
      };
    },
  };
}

function buildSystemInstruction(lang: string): string {
  const aiLangName = getLanguageInfo(lang).aiName;
  return [
    'You are Loom Assistant inside a calm, privacy-first personal OS.',
    `Respond in concise ${aiLangName}.`,
    'Provide grounded, practical advice strictly using the opted-in JSON context supplied by the user.',
    'Keep prose brief (under 140 words) and calm in tone.',
    'Optionally return ONLY a JSON object with shape:',
    '{"text":"markdown reply","proposedActions":[{"type":"create_event|create_journal_note|log_mood|start_pomodoro|reschedule_event","label":"short button label","payload":{...}}]}',
    'Valid payloads: create_event{title,date:YYYY-MM-DD,startTime:HH:MM,endTime:HH:MM,energy:draining|neutral|energizing,section:Work|Health|Activities|Hobbies|Production}; create_journal_note{title,date,section,content}; log_mood{date,slot:morning|afternoon|evening,score:1-5,activities:[],note}; start_pomodoro{title,section,durationMinutes:25}; reschedule_event{eventId,eventTitle,fromDate,toDate,reason}.',
    'Only use real eventId values from the provided context for reschedule_event.',
  ].join(' ');
}

/**
 * BYOK Google Gemini API Adapter (called directly from the user's browser using their own key).
 */
export function createGeminiAdapter({
  apiKey,
  model = 'gemini-2.5-flash',
}: {
  apiKey: string;
  model?: string;
}): AssistantAdapter {
  return {
    id: 'gemini',
    isMock: false,
    async respond(
      prompt: string,
      rawContext: unknown,
      lang = 'en',
      t: TranslatorFn | null = null
    ): Promise<AssistantResponse> {
      if (!apiKey) throw new Error('Gemini API key is missing.');
      const chosenModel = model || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(chosenModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: buildSystemInstruction(lang) }] },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Opted-in user context (JSON):\n${JSON.stringify(rawContext)}\n\nUser question: ${prompt}`,
                },
              ],
            },
          ],
        }),
      });

      if (!res.ok) {
        throw new Error(`Gemini API returned HTTP ${res.status}. Verify your API key and model name.`);
      }
      const data = (await res.json()) as GeminiResponseJson;
      const rawText =
        data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
      const parsed = parseAssistantResponse(
        rawText,
        isRecord(rawContext) ? (rawContext as Partial<AssistantContext>) : null,
        lang,
        t
      );

      return {
        text: parsed.text,
        proposedActions: parsed.proposedActions,
        mode: 'gemini',
      };
    },
  };
}

/**
 * BYOK OpenAI-compatible Chat Completions Adapter (OpenAI, local Ollama, LM Studio, etc.).
 */
export function createOpenAICompatibleAdapter({
  apiKey,
  endpoint = DEFAULT_AI_CONFIG.endpoint,
  model = 'gpt-4o-mini',
}: {
  apiKey?: string;
  endpoint?: string;
  model?: string;
}): AssistantAdapter {
  return {
    id: 'openai',
    isMock: false,
    async respond(
      prompt: string,
      rawContext: unknown,
      lang = 'en',
      t: TranslatorFn | null = null
    ): Promise<AssistantResponse> {
      if (!isValidAiEndpoint(endpoint)) {
        throw new Error(
          'Invalid endpoint URL. Use https:// (or http://localhost for local models).'
        );
      }
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: model || 'gpt-4o-mini',
          messages: [
            { role: 'system', content: buildSystemInstruction(lang) },
            {
              role: 'user',
              content: `Opted-in user context (JSON):\n${JSON.stringify(rawContext)}\n\nUser question: ${prompt}`,
            },
          ],
          temperature: 0.4,
        }),
      });

      if (!res.ok) {
        throw new Error(`OpenAI-compatible endpoint returned HTTP ${res.status}.`);
      }
      const data = (await res.json()) as OpenAIResponseJson;
      const rawText = data?.choices?.[0]?.message?.content || '';
      const parsed = parseAssistantResponse(
        rawText,
        isRecord(rawContext) ? (rawContext as Partial<AssistantContext>) : null,
        lang,
        t
      );

      return {
        text: parsed.text,
        proposedActions: parsed.proposedActions,
        mode: 'openai',
      };
    },
  };
}

export function createAssistantAdapter(config?: Partial<AIConfig> | null): AssistantAdapter {
  if (config?.provider === 'gemini' && config.apiKey?.trim()) {
    return createGeminiAdapter({ apiKey: config.apiKey.trim(), model: config.model });
  }
  if (
    config?.provider === 'openai' &&
    isValidAiEndpoint(config.endpoint || DEFAULT_AI_CONFIG.endpoint) &&
    (config.apiKey?.trim() ||
      /^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(config.endpoint || ''))
  ) {
    return createOpenAICompatibleAdapter({
      apiKey: config.apiKey?.trim() || '',
      endpoint: config.endpoint || DEFAULT_AI_CONFIG.endpoint,
      model: config.model,
    });
  }
  return createLocalMockAdapter();
}

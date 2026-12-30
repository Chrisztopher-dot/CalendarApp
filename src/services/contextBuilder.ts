import { addDays, format, subDays } from 'date-fns';
import { expandEventsForRange } from '../utils/recurrence.js';
import {
  calculateDailyEnergyBudget,
  calculateWeeklyEnergyBudget,
  resolveEnergyCapacity,
} from './energyBudget.ts';
import { generateOnDeviceInsights } from './analyticsEngine.ts';

export type ContextScopeKey =
  | 'calendar'
  | 'energyAndHabits'
  | 'mood'
  | 'goals'
  | 'journal';

export interface ContextScopes {
  includeCalendar?: boolean;
  includeEnergyAndHabits?: boolean;
  includeMood?: boolean;
  includeGoals?: boolean;
  includeJournal?: boolean;
}

export interface EventSummary {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  section: string;
  energy: 'draining' | 'neutral' | 'energizing';
  isRecurring: boolean;
}

export interface DayEnergyLoad {
  date: string;
  drainingHours: number;
  energizingHours: number;
  eventCount: number;
  isOverloaded: boolean;
}

export interface CalendarContextSummary {
  todayEvents: EventSummary[];
  upcomingEvents: EventSummary[];
}

export interface HabitContextItem {
  title: string;
  doneToday: boolean;
  streak: number;
}

export interface EnergyAndHabitsContextSummary {
  capacityHours: number;
  todayBudget: {
    drainingHours: number;
    energizingHours: number;
    netBalance: number;
    isOverloaded: boolean;
    status: string;
  };
  weeklyBudget: {
    drainingHours: number;
    energizingHours: number;
    isOverloaded: boolean;
    overloadedDays: string[];
    lightestDay: string;
    dayLoads: DayEnergyLoad[];
  };
  habitsCompletedToday: number;
  habitsTotal: number;
  habits: HabitContextItem[];
}

export interface MoodInsightSummary {
  id: string;
  titleKey?: string;
  detailKey?: string;
  params?: Record<string, string | number>;
  titleEn: string;
  detailEn: string;
  titleSv: string;
  detailSv: string;
  metric: string;
}

export interface MoodContextSummary {
  recentLogCount: number;
  averageScore: number | null;
  todaySlotsLogged: string[];
  topInsights: MoodInsightSummary[];
}

export interface GoalContextItem {
  title: string;
  period: string;
  section: string;
  progress: number;
  targetDate: string;
  notesExcerpt: string;
}

export interface GoalsContextSummary {
  activeCount: number;
  completedCount: number;
  activeGoals: GoalContextItem[];
}

export interface JournalExcerptItem {
  title: string;
  date: string;
  section: string;
  excerpt: string;
}

export interface JournalContextSummary {
  recentCount: number;
  excerpts: JournalExcerptItem[];
}

export interface AssistantContext {
  date: string;
  time: string;
  includedScopes: ContextScopeKey[];
  calendar?: CalendarContextSummary;
  energyAndHabits?: EnergyAndHabitsContextSummary;
  mood?: MoodContextSummary;
  goals?: GoalsContextSummary;
  journal?: JournalContextSummary;
}

export const DEFAULT_CONTEXT_SCOPES: Required<ContextScopes> = {
  includeCalendar: true,
  includeEnergyAndHabits: true,
  includeMood: false,
  includeGoals: false,
  includeJournal: false,
};

const MAX_TODAY_EVENTS = 12;
const MAX_UPCOMING_EVENTS = 12;
const MAX_HABITS = 10;
const MAX_GOALS = 6;
const MAX_JOURNAL_EXCERPTS = 5;
const MAX_MOOD_LOGS = 21;

function clip(text: unknown, maxLen: number): string {
  return String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizeEnergy(raw: unknown): 'draining' | 'neutral' | 'energizing' {
  return raw === 'draining' || raw === 'energizing' ? raw : 'neutral';
}

function computeHabitStreak(completedDates: string[] = [], now: Date): number {
  const dateSet = new Set(completedDates);
  let cursor = now;
  const todayStr = format(cursor, 'yyyy-MM-dd');
  if (!dateSet.has(todayStr)) {
    cursor = subDays(cursor, 1);
  }
  let streak = 0;
  while (dateSet.has(format(cursor, 'yyyy-MM-dd'))) {
    streak += 1;
    cursor = subDays(cursor, 1);
    if (streak > 3650) break;
  }
  return streak;
}

function summarizeEvent(ev: Record<string, any>): EventSummary {
  const rawId = String(ev.id || '');
  const baseId = rawId.split('__')[0];
  const isRecurring = Boolean(ev.recurrence && ev.recurrence !== 'none') || rawId.includes('__');
  return {
    id: isRecurring ? rawId : baseId,
    title: clip(ev.title, 80),
    date: String(ev.date || ''),
    startTime: String(ev.startTime || '').slice(0, 5),
    endTime: String(ev.endTime || '').slice(0, 5),
    section: clip(ev.section || 'Work', 24),
    energy: normalizeEnergy(ev.energy),
    isRecurring,
  };
}

/**
 * Strictly opt-in, token-efficient context builder for Loom Assistant.
 * - Never includes media blobs, data URLs, auth secrets, or sealed future capsules.
 * - Unchecked scopes are completely omitted from the returned object.
 */
export function buildAssistantContext(
  userData: Record<string, any> = {},
  scopes: ContextScopes = {},
  now: Date = new Date()
): AssistantContext {
  const resolved: Required<ContextScopes> = {
    includeCalendar: scopes.includeCalendar ?? DEFAULT_CONTEXT_SCOPES.includeCalendar,
    includeEnergyAndHabits:
      scopes.includeEnergyAndHabits ?? DEFAULT_CONTEXT_SCOPES.includeEnergyAndHabits,
    includeMood: scopes.includeMood ?? DEFAULT_CONTEXT_SCOPES.includeMood,
    includeGoals: scopes.includeGoals ?? DEFAULT_CONTEXT_SCOPES.includeGoals,
    includeJournal: scopes.includeJournal ?? DEFAULT_CONTEXT_SCOPES.includeJournal,
  };

  const todayStr = format(now, 'yyyy-MM-dd');
  const tomorrowStr = format(addDays(now, 1), 'yyyy-MM-dd');
  const weekEndStr = format(addDays(now, 6), 'yyyy-MM-dd');
  const capacity = resolveEnergyCapacity(userData?.settings);
  const rawEvents = Array.isArray(userData?.events) ? userData.events : [];

  const ctx: AssistantContext = {
    date: todayStr,
    time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    includedScopes: [],
  };

  if (resolved.includeCalendar) {
    const todayEvents = expandEventsForRange(rawEvents, todayStr, todayStr)
      .sort((a: any, b: any) => String(a.startTime || '').localeCompare(String(b.startTime || '')))
      .slice(0, MAX_TODAY_EVENTS)
      .map(summarizeEvent);

    const upcomingEvents = expandEventsForRange(rawEvents, tomorrowStr, weekEndStr)
      .sort(
        (a: any, b: any) =>
          String(a.date || '').localeCompare(String(b.date || '')) ||
          String(a.startTime || '').localeCompare(String(b.startTime || ''))
      )
      .slice(0, MAX_UPCOMING_EVENTS)
      .map(summarizeEvent);

    ctx.calendar = {
      todayEvents,
      upcomingEvents,
    };
    ctx.includedScopes.push('calendar');
  }

  if (resolved.includeEnergyAndHabits) {
    const todayExpanded = expandEventsForRange(rawEvents, todayStr, todayStr);
    const todayBudgetRaw = calculateDailyEnergyBudget(todayExpanded, capacity, todayStr);
    const weeklyRaw = calculateWeeklyEnergyBudget(rawEvents, now, capacity);

    // Next 7 calendar days starting tomorrow for smart reschedule target selection
    const dayLoads: DayEnergyLoad[] = [];
    for (let i = 0; i < 7; i += 1) {
      const targetDate = format(addDays(now, i), 'yyyy-MM-dd');
      const dayEvents = expandEventsForRange(rawEvents, targetDate, targetDate);
      const dayBudget = calculateDailyEnergyBudget(dayEvents, capacity, targetDate);
      dayLoads.push({
        date: targetDate,
        drainingHours: dayBudget.drainingHours,
        energizingHours: dayBudget.energizingHours,
        eventCount: dayEvents.length,
        isOverloaded: dayBudget.isOverloaded,
      });
    }

    const futureLoads = dayLoads.slice(1);
    const lightestDayObj = futureLoads.reduce(
      (best, cur) =>
        cur.drainingHours < best.drainingHours ||
        (cur.drainingHours === best.drainingHours && cur.eventCount < best.eventCount)
          ? cur
          : best,
      futureLoads[0] || { date: tomorrowStr, drainingHours: 0, eventCount: 0 }
    );

    const rawHabits = Array.isArray(userData?.habits) ? userData.habits : [];
    const habits: HabitContextItem[] = rawHabits.slice(0, MAX_HABITS).map((h: any) => {
      const completed = Array.isArray(h.completedDates) ? h.completedDates : [];
      return {
        title: clip(h.title, 60),
        doneToday: completed.includes(todayStr),
        streak: computeHabitStreak(completed, now),
      };
    });

    ctx.energyAndHabits = {
      capacityHours: capacity,
      todayBudget: {
        drainingHours: todayBudgetRaw.drainingHours,
        energizingHours: todayBudgetRaw.energizingHours,
        netBalance: todayBudgetRaw.netBalance,
        isOverloaded: todayBudgetRaw.isOverloaded,
        status: todayBudgetRaw.status,
      },
      weeklyBudget: {
        drainingHours: weeklyRaw.drainingHours,
        energizingHours: weeklyRaw.energizingHours,
        isOverloaded: weeklyRaw.isOverloaded,
        overloadedDays: weeklyRaw.overloadedDays
          .map((d: any) => (typeof d === 'string' ? d : String(d?.date || '')))
          .filter(Boolean),
        lightestDay: lightestDayObj.date,
        dayLoads,
      },
      habitsCompletedToday: rawHabits.filter((h: any) =>
        Array.isArray(h.completedDates) ? h.completedDates.includes(todayStr) : false
      ).length,
      habitsTotal: rawHabits.length,
      habits,
    };
    ctx.includedScopes.push('energyAndHabits');
  }

  if (resolved.includeMood) {
    const rawMoods = Array.isArray(userData?.moods) ? userData.moods : [];
    const recentMoods = rawMoods
      .slice()
      .sort((a: any, b: any) => String(b.date || '').localeCompare(String(a.date || '')))
      .slice(0, MAX_MOOD_LOGS);

    const validScores = recentMoods
      .map((m: any) => Number(m.score))
      .filter((s: number) => Number.isFinite(s) && s >= 1 && s <= 5);
    const averageScore =
      validScores.length > 0
        ? Number((validScores.reduce((sum: number, s: number) => sum + s, 0) / validScores.length).toFixed(2))
        : null;

    const todaySlotsLogged = rawMoods
      .filter((m: any) => m?.date === todayStr && m?.slot)
      .map((m: any) => String(m.slot));

    const insights = generateOnDeviceInsights(userData);
    ctx.mood = {
      recentLogCount: recentMoods.length,
      averageScore,
      todaySlotsLogged,
      topInsights: insights.slice(0, 3).map((ins: any) => ({
        id: ins.id,
        titleKey: ins.titleKey,
        detailKey: ins.detailKey,
        params: ins.params,
        titleEn: ins.titleEn,
        detailEn: ins.detailEn,
        titleSv: ins.titleSv,
        detailSv: ins.detailSv,
        metric: ins.metric,
      })),
    };
    ctx.includedScopes.push('mood');
  }

  if (resolved.includeGoals) {
    const rawGoals = Array.isArray(userData?.goals) ? userData.goals : [];
    const active = rawGoals.filter((g: any) => !g.completed);
    const completedCount = rawGoals.length - active.length;
    ctx.goals = {
      activeCount: active.length,
      completedCount,
      activeGoals: active.slice(0, MAX_GOALS).map((g: any) => ({
        title: clip(g.title, 80),
        period: clip(g.period || 'weekly', 16),
        section: clip(g.section || 'Work', 24),
        progress: Math.max(0, Math.min(100, Number(g.progress) || 0)),
        targetDate: String(g.targetDate || ''),
        notesExcerpt: clip(g.notes || '', 80),
      })),
    };
    ctx.includedScopes.push('goals');
  }

  if (resolved.includeJournal) {
    const rawNotes = Array.isArray(userData?.notes) ? userData.notes : [];
    // Strictly exclude archived notes & sealed future-self time capsules so private locked letters never leak
    const readable = rawNotes
      .filter((n: any) => !n?.archived && (!n?.unlockDate || String(n.unlockDate) <= todayStr))
      .slice()
      .sort((a: any, b: any) => String(b.date || '').localeCompare(String(a.date || '')));

    ctx.journal = {
      recentCount: readable.length,
      excerpts: readable.slice(0, MAX_JOURNAL_EXCERPTS).map((n: any) => ({
        title: clip(n.title, 80),
        date: String(n.date || ''),
        section: clip(n.section || 'Work', 24),
        excerpt: clip(String(n.content || '').replace(/[#*_>`-]+/g, ' '), 160),
      })),
    };
    ctx.includedScopes.push('journal');
  }

  return ctx;
}

/**
 * Lightweight token estimate for displaying context compactness in the drawer.
 */
export function estimateContextTokens(context: AssistantContext | null | undefined): number {
  if (!context) return 0;
  try {
    return Math.ceil(JSON.stringify(context).length / 4);
  } catch {
    return 0;
  }
}

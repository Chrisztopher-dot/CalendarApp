import { format, startOfWeek, endOfWeek, eachDayOfInterval, parseISO } from 'date-fns';
import { expandEventsForRange } from '../utils/recurrence.js';
import type { CalendarEvent, EnergyBudgetSummary, UserSettings } from '../types/loom.d.ts';

export const DEFAULT_DAILY_ENERGY_CAPACITY = 4; // 4 hours of draining load per day before overload

export interface DetailedDailyEnergyBudget extends EnergyBudgetSummary {
  date: string;
  neutralHours: number;
}

export interface WeeklyEnergyBudgetSummary {
  startStr: string;
  endStr: string;
  days: DetailedDailyEnergyBudget[];
  drainingHours: number;
  neutralHours: number;
  energizingHours: number;
  totalHours: number;
  weeklyCapacity: number;
  loadRatio: number;
  netBalance: number;
  overloadedDays: string[];
  isOverloaded: boolean;
}

export interface DayEnergySnapshot {
  events: CalendarEvent[];
  budget: DetailedDailyEnergyBudget;
}

function parseTimeToMinutes(hhmm?: string | null): number | null {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const parts = hhmm.split(':');
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Compute duration in hours for a single calendar event (clamped to 0.25..12h, defaults to 1h).
 */
export function getEventDurationHours(event?: Partial<CalendarEvent> | null): number {
  const start = parseTimeToMinutes(event?.startTime);
  const end = parseTimeToMinutes(event?.endTime);
  if (start === null || end === null || end <= start) return 1;
  return Math.max(0.25, Math.min(12, Number(((end - start) / 60).toFixed(2))));
}

/**
 * Normalize daily draining-energy capacity setting (1..12 hours).
 */
export function resolveEnergyCapacity(settings?: Partial<UserSettings> | null): number {
  const raw = Number(settings?.energyCapacity);
  if (!Number.isFinite(raw)) return DEFAULT_DAILY_ENERGY_CAPACITY;
  return Math.max(1, Math.min(12, Math.round(raw * 2) / 2));
}

/**
 * Calculate the Energy Budget summary for a list of events on a single day.
 */
export function calculateDailyEnergyBudget(
  events: Array<Partial<CalendarEvent> | null | undefined> = [],
  capacity: number = DEFAULT_DAILY_ENERGY_CAPACITY,
  dateStr = ''
): DetailedDailyEnergyBudget {
  const safeCap = Math.max(1, Number(capacity) || DEFAULT_DAILY_ENERGY_CAPACITY);
  let drainingCount = 0;
  let neutralCount = 0;
  let energizingCount = 0;
  let drainingHours = 0;
  let neutralHours = 0;
  let energizingHours = 0;

  for (const ev of events) {
    if (!ev) continue;
    const dur = getEventDurationHours(ev);
    const tag = ev.energy || 'neutral';
    if (tag === 'draining') {
      drainingCount += 1;
      drainingHours += dur;
    } else if (tag === 'energizing') {
      energizingCount += 1;
      energizingHours += dur;
    } else {
      neutralCount += 1;
      neutralHours += dur;
    }
  }

  drainingHours = Number(drainingHours.toFixed(1));
  neutralHours = Number(neutralHours.toFixed(1));
  energizingHours = Number(energizingHours.toFixed(1));

  // Total scheduled hours & load ratio against configured draining capacity
  const totalHours = Number((drainingHours + neutralHours + energizingHours).toFixed(1));
  const loadRatio = Number((drainingHours / safeCap).toFixed(2));
  const netBalance = Number((energizingHours - drainingHours).toFixed(1));
  const isOverloaded = drainingHours > safeCap;

  let status: EnergyBudgetSummary['status'] = 'light';
  if (isOverloaded) status = 'overloaded';
  else if (loadRatio >= 0.75) status = 'high';
  else if (drainingHours > 0 || energizingHours > 0 || neutralHours > 0) status = 'balanced';

  return {
    date: dateStr,
    drainingCount,
    neutralCount,
    energizingCount,
    drainingHours,
    neutralHours,
    energizingHours,
    totalHours,
    capacity: safeCap,
    loadRatio,
    netBalance,
    isOverloaded,
    status,
  };
}

/**
 * Calculate per-day and aggregate Energy Budget for the week containing `anchorDate`.
 */
export function calculateWeeklyEnergyBudget(
  events: CalendarEvent[] = [],
  anchorDate: Date | string = new Date(),
  capacity: number = DEFAULT_DAILY_ENERGY_CAPACITY
): WeeklyEnergyBudgetSummary {
  const anchor = anchorDate instanceof Date ? anchorDate : parseISO(String(anchorDate));
  const start = startOfWeek(anchor, { weekStartsOn: 1 });
  const end = endOfWeek(anchor, { weekStartsOn: 1 });
  const startStr = format(start, 'yyyy-MM-dd');
  const endStr = format(end, 'yyyy-MM-dd');

  const expanded = expandEventsForRange(events, startStr, endStr) as CalendarEvent[];
  const days = eachDayOfInterval({ start, end }).map((d) => {
    const dateStr = format(d, 'yyyy-MM-dd');
    const dayEvents = expanded.filter((e) => e.date === dateStr);
    return calculateDailyEnergyBudget(dayEvents, capacity, dateStr);
  });

  const drainingHours = Number(days.reduce((s, d) => s + d.drainingHours, 0).toFixed(1));
  const neutralHours = Number(days.reduce((s, d) => s + d.neutralHours, 0).toFixed(1));
  const energizingHours = Number(days.reduce((s, d) => s + d.energizingHours, 0).toFixed(1));
  const totalHours = Number((drainingHours + neutralHours + energizingHours).toFixed(1));
  const weeklyCapacity = Number((Math.max(1, capacity) * 5).toFixed(1)); // 5-day workweek baseline
  const overloadedDays = days.filter((d) => d.isOverloaded).map((d) => d.date);

  return {
    startStr,
    endStr,
    days,
    drainingHours,
    neutralHours,
    energizingHours,
    totalHours,
    weeklyCapacity,
    loadRatio: Number((drainingHours / weeklyCapacity).toFixed(2)),
    netBalance: Number((energizingHours - drainingHours).toFixed(1)),
    overloadedDays,
    isOverloaded: overloadedDays.length > 0 || drainingHours > weeklyCapacity,
  };
}

/**
 * Convenience helper returning events on `dateStr` (expanded for recurrence) + energy budget.
 */
export function getDayEnergySnapshot(
  events: CalendarEvent[] = [],
  dateStr: string,
  capacity: number = DEFAULT_DAILY_ENERGY_CAPACITY
): DayEnergySnapshot {
  const expanded = expandEventsForRange(events, dateStr, dateStr) as CalendarEvent[];
  return {
    events: expanded.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || '')),
    budget: calculateDailyEnergyBudget(expanded, capacity, dateStr),
  };
}

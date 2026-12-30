import { ACTIVITY_TAGS } from '../data/moodConstants.js';
import { calculateDailyEnergyBudget, resolveEnergyCapacity } from './energyBudget.ts';
import type {
  CalendarEvent,
  Habit,
  MoodEntry,
  OnDeviceInsight,
  UserData,
} from '../types/loom.d.ts';

export interface PomodoroWindowResult {
  startTime: string;
  endTime: string;
  windowLabel: string;
  count: number;
  totalSessions: number;
  sharePct: number;
}

export interface TagEveningCorrelation {
  tagId: string;
  emoji: string;
  labelSv: string;
  labelEn: string;
  avgWith: number;
  avgWithout: number;
  delta: number;
  sampleSize: number;
}

export interface EnergyMoodCorrelation {
  delta: number;
  overloadedAvg: number;
  balancedAvg: number;
  overloadedDays: number;
  balancedDays: number;
}

export interface HabitMoodBoost {
  delta: number;
  avgWith: number;
  avgWithout: number;
  sampleSize: number;
}

export interface RichOnDeviceInsight extends OnDeviceInsight {
  emoji: string;
  positive: boolean;
  metric: string;
  titleKey: string;
  detailKey: string;
  params: Record<string, string | number>;
}

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

const ACTIVITY_LABELS_EN: Record<string, string> = {
  workout: 'Workout',
  food: 'Great Food',
  friends: 'Friends',
  home: 'Home Time',
  rest: 'Rest / Sleep',
  socialize: 'Socializing',
  work: 'Deep Work',
  family: 'Family',
  outdoors: 'Outdoors / Nature',
  reading: 'Reading',
  gaming: 'Gaming',
  creative: 'Creative / Music',
};

/**
 * Deterministic On-Device Analytics & Correlation Engine for Loom.
 * Runs 100% locally over IndexedDB user data with zero network calls.
 */

function parseMinutes(hhmm?: string | null): number | null {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const parts = hhmm.split(':');
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function fmtMinutes(totalMin: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(totalMin)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function isPomodoroEvent(event?: Partial<CalendarEvent> | null): boolean {
  if (!event) return false;
  const title = String(event.title || '');
  const desc = String(event.description || '');
  return (
    title.includes('⏱') ||
    /\(25m\)/i.test(title) ||
    /focus\s*session|pomodoro|fokuspass|fokustimer/i.test(`${title} ${desc}`)
  );
}

/**
 * Find the highest-density 2.5-hour (150 min) Pomodoro completion window.
 */
export function findBestPomodoroWindow(
  events: Array<Partial<CalendarEvent>> = [],
  minSessions = 2
): PomodoroWindowResult | null {
  const sessions = events
    .filter((ev) => isPomodoroEvent(ev))
    .map((ev) => parseMinutes(ev.startTime))
    .filter((m): m is number => m !== null);

  if (sessions.length < minSessions) return null;

  const WINDOW_MIN = 150; // 2.5 hours
  let bestStart: number | null = null;
  let bestCount = 0;

  for (let start = 6 * 60; start <= 21 * 60; start += 30) {
    const end = start + WINDOW_MIN;
    const count = sessions.filter((m) => m >= start && m < end).length;
    if (count > bestCount) {
      bestCount = count;
      bestStart = start;
    }
  }

  if (bestStart === null || bestCount < minSessions) return null;

  // Snap window start to the earliest session inside the winning cluster (floored to 30m)
  const endWin = bestStart + WINDOW_MIN;
  const matched = sessions.filter((m) => m >= bestStart && m < endWin);
  const snappedStart = Math.floor(Math.min(...matched) / 30) * 30;
  const sharePct = Math.round((bestCount / sessions.length) * 100);
  return {
    startTime: fmtMinutes(snappedStart),
    endTime: fmtMinutes(snappedStart + WINDOW_MIN),
    windowLabel: `${fmtMinutes(snappedStart)}–${fmtMinutes(snappedStart + WINDOW_MIN)}`,
    count: bestCount,
    totalSessions: sessions.length,
    sharePct,
  };
}

/**
 * Compute correlation between activity tags present on a day and that day's evening mood.
 */
export function computeTagEveningCorrelations(
  moods: Array<Partial<MoodEntry>> = [],
  minDays = 2
): TagEveningCorrelation[] {
  const byDate = new Map<string, { tags: Set<string>; eveningScore: number | null; scores: number[] }>();
  for (const m of moods) {
    if (!m?.date) continue;
    if (!byDate.has(m.date)) {
      byDate.set(m.date, { tags: new Set(), eveningScore: null, scores: [] });
    }
    const bucket = byDate.get(m.date)!;
    const sc = Number(m.score);
    if (Number.isFinite(sc) && sc >= 1 && sc <= 5) {
      bucket.scores.push(sc);
      if (m.slot === 'evening') bucket.eveningScore = sc;
    }
    (m.activities || []).forEach((tag) => bucket.tags.add(tag));
  }

  const allDaysWithEvening = [...byDate.values()].filter(
    (d): d is { tags: Set<string>; eveningScore: number; scores: number[] } => d.eveningScore !== null
  );
  if (allDaysWithEvening.length < minDays + 1) return [];

  const allTags = new Set<string>();
  allDaysWithEvening.forEach((d) => d.tags.forEach((t) => allTags.add(t)));

  const results: TagEveningCorrelation[] = [];
  for (const tagId of allTags) {
    const withTag = allDaysWithEvening.filter((d) => d.tags.has(tagId));
    const withoutTag = allDaysWithEvening.filter((d) => !d.tags.has(tagId));
    if (withTag.length < minDays || withoutTag.length < 1) continue;

    const avgWith = withTag.reduce((s, d) => s + d.eveningScore, 0) / withTag.length;
    const avgWithout = withoutTag.reduce((s, d) => s + d.eveningScore, 0) / withoutTag.length;
    const delta = Number((avgWith - avgWithout).toFixed(2));
    if (Math.abs(delta) < 0.25) continue;

    const meta = (ACTIVITY_TAGS as Array<{ id: string; label: string; emoji: string }>).find(
      (t) => t.id === tagId
    );
    results.push({
      tagId,
      emoji: meta?.emoji || '✨',
      labelSv: meta?.label || tagId,
      labelEn: ACTIVITY_LABELS_EN[tagId] || meta?.label || tagId,
      avgWith: Number(avgWith.toFixed(2)),
      avgWithout: Number(avgWithout.toFixed(2)),
      delta,
      sampleSize: withTag.length,
    });
  }

  return results.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}

/**
 * Compare mood on energy-overloaded days vs balanced days.
 */
export function computeEnergyMoodCorrelation(
  events: Array<Partial<CalendarEvent>> = [],
  moods: Array<Partial<MoodEntry>> = [],
  capacity = 4
): EnergyMoodCorrelation | null {
  const byDateEvents = new Map<string, Array<Partial<CalendarEvent>>>();
  for (const ev of events) {
    if (!ev?.date) continue;
    if (!byDateEvents.has(ev.date)) byDateEvents.set(ev.date, []);
    byDateEvents.get(ev.date)!.push(ev);
  }

  const byDateMood = new Map<string, number[]>();
  for (const m of moods) {
    if (!m?.date) continue;
    if (!byDateMood.has(m.date)) byDateMood.set(m.date, []);
    byDateMood.get(m.date)!.push(Number(m.score) || 0);
  }

  const overloadedScores: number[] = [];
  const balancedScores: number[] = [];

  for (const [dateStr, scores] of byDateMood.entries()) {
    const valid = scores.filter((s) => s > 0);
    if (valid.length === 0) continue;
    const dayAvg = valid.reduce((a, b) => a + b, 0) / valid.length;
    const dayEvents = byDateEvents.get(dateStr) || [];
    const budget = calculateDailyEnergyBudget(dayEvents, capacity, dateStr);
    if (budget.isOverloaded) overloadedScores.push(dayAvg);
    else balancedScores.push(dayAvg);
  }

  if (overloadedScores.length < 1 || balancedScores.length < 2) return null;

  const avgOver = overloadedScores.reduce((a, b) => a + b, 0) / overloadedScores.length;
  const avgBal = balancedScores.reduce((a, b) => a + b, 0) / balancedScores.length;
  const delta = Number((avgOver - avgBal).toFixed(2));
  if (Math.abs(delta) < 0.2) return null;

  return {
    delta,
    overloadedAvg: Number(avgOver.toFixed(2)),
    balancedAvg: Number(avgBal.toFixed(2)),
    overloadedDays: overloadedScores.length,
    balancedDays: balancedScores.length,
  };
}

/**
 * Compute mood difference on days where at least one habit was completed vs none.
 */
export function computeHabitMoodBoost(
  habits: Array<Partial<Habit>> = [],
  moods: Array<Partial<MoodEntry>> = []
): HabitMoodBoost | null {
  if (!Array.isArray(habits) || habits.length === 0) return null;
  const habitDates = new Set<string>();
  habits.forEach((h) => (h.completedDates || []).forEach((d) => habitDates.add(d)));
  if (habitDates.size === 0) return null;

  const byDate = new Map<string, number[]>();
  for (const m of moods) {
    if (!m?.date) continue;
    if (!byDate.has(m.date)) byDate.set(m.date, []);
    byDate.get(m.date)!.push(Number(m.score) || 0);
  }

  const withHabit: number[] = [];
  const withoutHabit: number[] = [];
  for (const [dateStr, scores] of byDate.entries()) {
    const valid = scores.filter((s) => s > 0);
    if (valid.length === 0) continue;
    const avg = valid.reduce((a, b) => a + b, 0) / valid.length;
    if (habitDates.has(dateStr)) withHabit.push(avg);
    else withoutHabit.push(avg);
  }

  if (withHabit.length < 2 || withoutHabit.length < 2) return null;
  const avgWith = withHabit.reduce((a, b) => a + b, 0) / withHabit.length;
  const avgWithout = withoutHabit.reduce((a, b) => a + b, 0) / withoutHabit.length;
  const delta = Number((avgWith - avgWithout).toFixed(2));
  if (Math.abs(delta) < 0.15) return null;

  return {
    delta,
    avgWith: Number(avgWith.toFixed(2)),
    avgWithout: Number(avgWithout.toFixed(2)),
    sampleSize: withHabit.length,
  };
}

/**
 * Master On-Device Correlation Engine returning ranked, human-readable bilingual insights.
 */
export function generateOnDeviceInsights(
  userData: Partial<UserData> | Record<string, unknown> = {},
  t: TranslateFn = (k) => k
): RichOnDeviceInsight[] {
  const data = userData as Partial<UserData>;
  const moods = Array.isArray(data?.moods) ? data.moods : [];
  const events = Array.isArray(data?.events) ? data.events : [];
  const habits = Array.isArray(data?.habits) ? data.habits : [];
  const capacity = resolveEnergyCapacity(data?.settings);

  const insights: RichOnDeviceInsight[] = [];

  // 1. Tag -> Evening mood correlations (top 2 positive + top 1 negative if present)
  const tagCorrelations = computeTagEveningCorrelations(moods, 2);
  const topPositive = tagCorrelations.filter((c) => c.delta > 0).slice(0, 2);
  const topNegative = tagCorrelations.filter((c) => c.delta < 0).slice(0, 1);

  for (const item of [...topPositive, ...topNegative]) {
    const trKey = `mood.activities.${item.tagId}`;
    const trVal = t(trKey);
    const hasT = Boolean(trVal && trVal !== trKey);
    const labelDisplaySv = hasT ? trVal : item.labelSv;
    const labelDisplayEn = hasT ? trVal : item.labelEn;
    const sign = item.delta >= 0 ? `+${item.delta.toFixed(1)}` : item.delta.toFixed(1);
    insights.push({
      id: `tag-evening-${item.tagId}`,
      kind: 'tag_evening',
      emoji: item.emoji,
      impact: Math.abs(item.delta),
      positive: item.delta >= 0,
      sampleSize: item.sampleSize,
      metric: sign,
      titleKey: 'insightCards.tagTitle',
      detailKey: 'insightCards.tagDetail',
      params: {
        tag: labelDisplayEn,
        sign,
        with: item.avgWith.toFixed(1),
        without: item.avgWithout.toFixed(1),
        count: item.sampleSize,
      },
      titleSv: `Dagar taggade "${labelDisplaySv}"`,
      titleEn: `Days tagged "${labelDisplayEn}"`,
      detailSv: `Ditt kvällshumör är i snitt ${sign} (${item.avgWith.toFixed(1)} vs ${item.avgWithout.toFixed(1)}) över ${item.sampleSize} dagar.`,
      detailEn: `Your evening mood averages ${sign} ${item.delta >= 0 ? 'higher' : 'lower'} (${item.avgWith.toFixed(1)} vs ${item.avgWithout.toFixed(1)}) across ${item.sampleSize} days.`,
    });
  }

  // 2. Best Pomodoro focus completion window
  const bestWindow = findBestPomodoroWindow(events, 2);
  if (bestWindow) {
    insights.push({
      id: 'pomodoro-best-window',
      kind: 'pomodoro_window',
      emoji: '⏱️',
      impact: 1.5,
      positive: true,
      sampleSize: bestWindow.totalSessions,
      metric: bestWindow.windowLabel,
      titleKey: 'insightCards.pomodoroTitle',
      detailKey: 'insightCards.pomodoroDetail',
      params: {
        window: bestWindow.windowLabel,
        pct: bestWindow.sharePct,
        count: bestWindow.count,
        total: bestWindow.totalSessions,
      },
      titleSv: `Bästa fokusfönster: ${bestWindow.windowLabel}`,
      titleEn: `Best Pomodoro window: ${bestWindow.windowLabel}`,
      detailSv: `${bestWindow.sharePct}% av dina loggade fokuspass (${bestWindow.count}/${bestWindow.totalSessions}) slutfördes här.`,
      detailEn: `${bestWindow.sharePct}% of your logged focus sessions (${bestWindow.count}/${bestWindow.totalSessions}) finished in this window.`,
    });
  }

  // 3. Energy overload vs mood
  const energyImpact = computeEnergyMoodCorrelation(events, moods, capacity);
  if (energyImpact) {
    const sign = energyImpact.delta >= 0 ? `+${energyImpact.delta.toFixed(1)}` : energyImpact.delta.toFixed(1);
    insights.push({
      id: 'energy-overload-impact',
      kind: 'energy_overload',
      emoji: energyImpact.delta < 0 ? '🔋' : '⚡',
      impact: Math.abs(energyImpact.delta) + 0.3,
      positive: energyImpact.delta >= 0,
      sampleSize: energyImpact.overloadedDays,
      metric: sign,
      titleKey: 'insightCards.energyTitle',
      detailKey: 'insightCards.energyDetail',
      params: {
        capacity,
        sign,
        over: energyImpact.overloadedAvg.toFixed(1),
        bal: energyImpact.balancedAvg.toFixed(1),
      },
      titleSv: 'Energikapacitet & humör',
      titleEn: 'Energy load & mood',
      detailSv: `På dagar över ${capacity}h krävande last ligger snitthumöret på ${sign} (${energyImpact.overloadedAvg.toFixed(1)} vs ${energyImpact.balancedAvg.toFixed(1)}).`,
      detailEn: `On days above ${capacity}h draining load, average mood shifts ${sign} (${energyImpact.overloadedAvg.toFixed(1)} vs ${energyImpact.balancedAvg.toFixed(1)}).`,
    });
  }

  // 4. Habit consistency boost
  const habitBoost = computeHabitMoodBoost(habits, moods);
  if (habitBoost) {
    const sign = habitBoost.delta >= 0 ? `+${habitBoost.delta.toFixed(1)}` : habitBoost.delta.toFixed(1);
    insights.push({
      id: 'habit-mood-boost',
      kind: 'habit_boost',
      emoji: '🔥',
      impact: Math.abs(habitBoost.delta),
      positive: habitBoost.delta >= 0,
      sampleSize: habitBoost.sampleSize,
      metric: sign,
      titleKey: 'insightCards.habitTitle',
      detailKey: 'insightCards.habitDetail',
      params: {
        sign,
        with: habitBoost.avgWith.toFixed(1),
        without: habitBoost.avgWithout.toFixed(1),
      },
      titleSv: 'Vanor & välmående',
      titleEn: 'Habits & well-being',
      detailSv: `Dagar när minst en vana checkades av hade ${sign} i snitthumör (${habitBoost.avgWith.toFixed(1)} vs ${habitBoost.avgWithout.toFixed(1)}).`,
      detailEn: `Days with at least one checked-off habit averaged ${sign} mood (${habitBoost.avgWith.toFixed(1)} vs ${habitBoost.avgWithout.toFixed(1)}).`,
    });
  }

  return insights.sort((a, b) => b.impact - a.impact);
}

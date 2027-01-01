import { addDays, format, subDays } from 'date-fns';
import { expandEventsForRange } from '../utils/recurrence.js';
import { ACTIVITY_TAGS } from '../data/moodConstants.js';
import { isPomodoroEvent } from './analyticsEngine.ts';
import { calculateDailyEnergyBudget, resolveEnergyCapacity } from './energyBudget.ts';
import type {
  CalendarEvent,
  Goal,
  Habit,
  MoodEntry,
  RitualSnapshot,
  TranslatorFn,
  UserData,
  WeeklyReviewMarkdownInput,
  WeeklyReviewSummary,
  WeeklyReviewTag,
} from '../types/loom.d.ts';

interface ActivityTagMeta {
  id: string;
  emoji?: string;
  label?: string;
}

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
 * Compute Morning Brief & Evening Shutdown summary snapshots.
 */
export function buildRitualSnapshot(
  userData: Partial<UserData> = {},
  now: Date = new Date()
): RitualSnapshot {
  const todayStr = format(now, 'yyyy-MM-dd');
  const tomorrowStr = format(addDays(now, 1), 'yyyy-MM-dd');
  const capacity = resolveEnergyCapacity(userData?.settings);

  const rawEvents: CalendarEvent[] = Array.isArray(userData?.events) ? userData.events : [];
  const todayEvents = (expandEventsForRange(rawEvents, todayStr, todayStr) as CalendarEvent[]).sort(
    (a, b) => (a.startTime || '').localeCompare(b.startTime || '')
  );
  const topEvents = todayEvents.slice(0, 3);
  const energyBudget = calculateDailyEnergyBudget(todayEvents, capacity, todayStr);

  const habits: Habit[] = Array.isArray(userData?.habits) ? userData.habits : [];
  const pendingHabits = habits.filter((h) => !(h.completedDates || []).includes(todayStr));
  const completedHabits = habits.filter((h) => (h.completedDates || []).includes(todayStr));

  // Rollover candidates: non-recurring, non-Pomodoro events scheduled today
  const rolloverCandidates = todayEvents.filter(
    (e) =>
      !e.isRecurringInstance &&
      (!e.recurrence || e.recurrence === 'none') &&
      !isPomodoroEvent(e)
  );

  const rawMoods: MoodEntry[] = Array.isArray(userData?.moods) ? userData.moods : [];
  const todayMoods = rawMoods.filter((m) => m.date === todayStr);
  const focusIntention = userData?.settings?.dailyFocus?.[todayStr] || '';

  return {
    todayStr,
    tomorrowStr,
    todayEvents,
    topEvents,
    energyBudget,
    habits,
    pendingHabits,
    completedHabits,
    rolloverCandidates,
    todayMoods,
    focusIntention,
  };
}

/**
 * Compute 7-day Weekly Review Wizard summary and formatted Markdown export.
 */
export function buildWeeklyReviewSummary(
  userData: Partial<UserData> = {},
  now: Date = new Date(),
  lang = 'en',
  t: TranslatorFn | null = null
): WeeklyReviewSummary {
  const endStr = format(now, 'yyyy-MM-dd');
  const startStr = format(subDays(now, 6), 'yyyy-MM-dd');
  const prevEndStr = format(subDays(now, 7), 'yyyy-MM-dd');
  const prevStartStr = format(subDays(now, 13), 'yyyy-MM-dd');

  const moods: MoodEntry[] = Array.isArray(userData?.moods) ? userData.moods : [];
  const weekMoods = moods.filter((m) => m?.date >= startStr && m?.date <= endStr);
  const prevMoods = moods.filter((m) => m?.date >= prevStartStr && m?.date <= prevEndStr);

  const avgMood =
    weekMoods.length > 0
      ? Number(
          (weekMoods.reduce((s, m) => s + (Number(m.score) || 0), 0) / weekMoods.length).toFixed(1)
        )
      : null;
  const prevAvgMood =
    prevMoods.length > 0
      ? Number(
          (prevMoods.reduce((s, m) => s + (Number(m.score) || 0), 0) / prevMoods.length).toFixed(1)
        )
      : null;
  const moodDelta =
    avgMood !== null && prevAvgMood !== null ? Number((avgMood - prevAvgMood).toFixed(1)) : null;

  // Top activity tags
  const tagCounts: Record<string, number> = {};
  weekMoods.forEach((m) => {
    (m.activities || []).forEach((act) => {
      tagCounts[act] = (tagCounts[act] || 0) + 1;
    });
  });

  const tagsMeta = ACTIVITY_TAGS as ActivityTagMeta[];
  const topTags: WeeklyReviewTag[] = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, count]) => {
      const meta = tagsMeta.find((tg) => tg.id === id);
      const trKey = `mood.activities.${id}`;
      const trVal = typeof t === 'function' ? t(trKey) : null;
      const label =
        trVal && trVal !== trKey
          ? trVal
          : lang === 'en'
            ? ACTIVITY_LABELS_EN[id] || meta?.label || id
            : meta?.label || id;
      return { id, emoji: meta?.emoji || '✨', label, count };
    });

  // Pomodoro focus sessions in last 7 days
  const rawEvents: CalendarEvent[] = Array.isArray(userData?.events) ? userData.events : [];
  const expandedWeekEvents = expandEventsForRange(rawEvents, startStr, endStr) as CalendarEvent[];
  const pomodoroCount = expandedWeekEvents.filter((e) => isPomodoroEvent(e)).length;
  const drainingEvents = expandedWeekEvents.filter((e) => e.energy === 'draining').length;
  const energizingEvents = expandedWeekEvents.filter((e) => e.energy === 'energizing').length;

  // Habits checked off in last 7 days
  const habits: Habit[] = Array.isArray(userData?.habits) ? userData.habits : [];
  const totalHabitCheckoffs = habits.reduce(
    (sum, h) => sum + (h.completedDates || []).filter((d) => d >= startStr && d <= endStr).length,
    0
  );
  const maxPossibleHabitCheckoffs = habits.length * 7;
  const habitRatePct =
    maxPossibleHabitCheckoffs > 0
      ? Math.round((totalHabitCheckoffs / maxPossibleHabitCheckoffs) * 100)
      : 0;

  // Goal progress
  const goals: Goal[] = Array.isArray(userData?.goals) ? userData.goals : [];
  const activeGoals = goals.filter((g) => !g.completed);
  const completedGoalsCount = goals.filter((g) => g.completed).length;
  const avgGoalProgress =
    goals.length > 0
      ? Math.round(goals.reduce((s, g) => s + (Number(g.progress) || 0), 0) / goals.length)
      : 0;

  const formatMarkdown = ({
    winText = '',
    lessonText = '',
    nextFocusText = '',
  }: WeeklyReviewMarkdownInput = {}): string => {
    const isSv = lang === 'sv';
    const tr = (key: string, fallback: string): string => {
      if (typeof t === 'function') {
        const val = t(key);
        if (val && val !== key) return val;
      }
      return fallback;
    };
    const deltaStr =
      moodDelta === null ? '' : moodDelta >= 0 ? ` (+${moodDelta})` : ` (${moodDelta})`;
    const tagLine =
      topTags.length > 0
        ? topTags.map((tg) => `${tg.emoji} ${tg.label} (${tg.count}×)`).join(', ')
        : tr('ritualExtra.mdNoTags', isSv ? 'Inga taggar ännu' : 'No tags yet');

    const lines = [
      `## ${tr('weeklyReview.title', isSv ? 'Veckoreflektion' : 'Weekly Review')} (${startStr} – ${endStr})`,
      '',
      `### ${tr('ritualExtra.mdKeyMetrics', isSv ? 'Nyckeltal' : 'Key Metrics')}`,
      `- **${tr('weeklyReview.avgMood', isSv ? 'Snitthumör' : 'Average Mood')}:** ${avgMood !== null ? `★ ${avgMood}/5${deltaStr}` : '—'} (${weekMoods.length} ${tr('ritualExtra.mdCheckins', 'check-ins')})`,
      `- **${tr('weeklyReview.pomodoros', isSv ? 'Fokuspass (Pomodoro)' : 'Completed Pomodoros')}:** ${pomodoroCount}`,
      `- **${tr('weeklyReview.habits', isSv ? 'Vanor' : 'Habit Consistency')}:** ${totalHabitCheckoffs}/${maxPossibleHabitCheckoffs} (${habitRatePct}%)`,
      `- **${tr('weeklyReview.goals', isSv ? 'Målframsteg' : 'Goal Progress')}:** ${avgGoalProgress}% (${completedGoalsCount}/${goals.length} ${tr('ritualExtra.mdCompleted', isSv ? 'klara' : 'completed')})`,
      `- **${tr('ritualExtra.mdEnergyMix', isSv ? 'Energibalans' : 'Energy Mix')}:** ⚡ ${energizingEvents} / 🔋 ${drainingEvents}`,
      `- **${tr('weeklyReview.topTags', isSv ? 'Vanligaste taggar' : 'Top Tags')}:** ${tagLine}`,
      '',
      `### ${tr('weeklyReview.winLabel', isSv ? 'Veckans vinst' : 'Biggest Win')}`,
      winText.trim() || tr('ritualExtra.mdNotRecorded', isSv ? '_Inte angivet._' : '_Not recorded._'),
      '',
      `### ${tr('weeklyReview.lessonLabel', isSv ? 'Lärdomar & reflektion' : 'Lessons & Reflection')}`,
      lessonText.trim() || tr('ritualExtra.mdNotRecorded', isSv ? '_Inte angivet._' : '_Not recorded._'),
      '',
      `### ${tr('weeklyReview.nextFocusLabel', isSv ? 'Fokus nästa vecka' : 'Next Week Focus')}`,
      nextFocusText.trim() || tr('ritualExtra.mdNotRecorded', isSv ? '_Inte angivet._' : '_Not recorded._'),
    ];

    return lines.join('\n');
  };

  return {
    startStr,
    endStr,
    moodCount: weekMoods.length,
    avgMood,
    prevAvgMood,
    moodDelta,
    topTags,
    pomodoroCount,
    drainingEvents,
    energizingEvents,
    totalHabitCheckoffs,
    maxPossibleHabitCheckoffs,
    habitRatePct,
    activeGoalsCount: activeGoals.length,
    completedGoalsCount,
    totalGoalsCount: goals.length,
    avgGoalProgress,
    formatMarkdown,
  };
}

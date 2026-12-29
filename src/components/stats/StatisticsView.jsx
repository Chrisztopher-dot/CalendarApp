import React, { useState } from 'react';
import { 
  Smile, 
  Target, 
  Calendar, 
  Layers, 
  Sparkles,
  Flame,
  TrendingUp
} from 'lucide-react';
import { format, parseISO, subDays, startOfDay } from 'date-fns';
import MoodCurveDiagram from './MoodCurveDiagram';
import DayDetailDrawer from './DayDetailDrawer';
import InsightsExtras from './InsightsExtras';
import OnDeviceInsightsCard from './OnDeviceInsightsCard';
import { calculateHabitStreak } from '../habits/HabitsCard.jsx';
import { runWithViewTransition } from '../common/ViewTransition.js';
import { ACTIVITY_TAGS } from '../../data/moodConstants.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { isSealedCapsule, translateOrFallback } from '../../utils/formatters.js';
import { expandEventsForRange } from '../../utils/recurrence.js';

const SECTION_KEYS = [
  { id: 'Work', key: 'work', color: 'bg-blue-500', barBg: 'bg-blue-500/20 text-blue-300' },
  { id: 'Health', key: 'health', color: 'bg-emerald-500', barBg: 'bg-emerald-500/20 text-emerald-300' },
  { id: 'Activities', key: 'activities', color: 'bg-amber-500', barBg: 'bg-amber-500/20 text-amber-300' },
  { id: 'Hobbies', key: 'hobbies', color: 'bg-purple-500', barBg: 'bg-purple-500/20 text-purple-300' },
  { id: 'Production', key: 'production', color: 'bg-pink-500', barBg: 'bg-pink-500/20 text-pink-300' },
];

const VALID_IDS = new Set(SECTION_KEYS.map((s) => s.id));
function resolveSectionId(sec) {
  if (!sec || sec === 'Socialize') return 'Activities';
  return VALID_IDS.has(sec) ? sec : 'Activities';
}

export default function StatisticsView({ 
  moods = [], 
  events = [], 
  goals = [], 
  notes = [], 
  media = [],
  habits = [],
  settings = {},
  onOpenWeeklyReview,
  onInspectDay = null
}) {
  const { t } = useLanguage();
  const [inspectedDate, setInspectedDate] = useState(null);

  // Compute section balance (distribution of events and goals across the 5 life domains)
  const rawCounts = SECTION_KEYS.map((s) => {
    const evCount = events.filter((e) => resolveSectionId(e.section) === s.id).length;
    const goalCount = goals.filter((g) => resolveSectionId(g.section) === s.id).length;
    return { ...s, evCount, goalCount, count: evCount + goalCount };
  });
  const totalItems = rawCounts.reduce((sum, item) => sum + item.count, 0);
  const sectionCounts = rawCounts.map((s) => {
    const pct = totalItems > 0 ? Math.round((s.count / totalItems) * 100) : 0;
    return { ...s, label: t(`sections.${s.key}`), pct };
  });

  // Goal completion rate
  const completedGoals = goals.filter(g => g.completed).length;
  const goalSuccessRate = goals.length > 0 
    ? Math.round((completedGoals / goals.length) * 100) 
    : 0;

  // Activity correlation with good mood (score >= 4)
  const activityMoodScores = {};
  moods.forEach(m => {
    (m.activities || []).forEach(act => {
      if (!activityMoodScores[act]) {
        activityMoodScores[act] = { total: 0, count: 0, highCount: 0 };
      }
      activityMoodScores[act].total += m.score;
      activityMoodScores[act].count += 1;
      if (m.score >= 4) activityMoodScores[act].highCount += 1;
    });
  });

  const rankedActivities = Object.entries(activityMoodScores)
    .map(([id, stats]) => {
      const avg = (stats.total / stats.count).toFixed(1);
      const tag = ACTIVITY_TAGS.find(tagItem => tagItem.id === id);
      return {
        id,
        tag,
        label: translateOrFallback(t, `mood.activities.${id}`, tag?.label || id),
        avg: Number(avg),
        count: stats.count
      };
    })
    .sort((a, b) => b.avg - a.avg || b.count - a.count)
    .slice(0, 6);

  // Day-of-week mood averages (Mon=0 .. Sun=6)
  const rawWeekDays = t('calendar.weekDays');
  const dayNames = Array.isArray(rawWeekDays)
    ? rawWeekDays
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const dowBuckets = Array.from({ length: 7 }, () => ({ total: 0, count: 0 }));
  moods.forEach((m) => {
    if (!m.date) return;
    const d = parseISO(m.date);
    if (Number.isNaN(d.getTime())) return;
    const dow = (d.getDay() + 6) % 7; // Monday = 0
    dowBuckets[dow].total += Number(m.score) || 0;
    dowBuckets[dow].count += 1;
  });
  const dowStats = dowBuckets.map((b, idx) => ({
    label: dayNames[idx],
    avg: b.count > 0 ? Number((b.total / b.count).toFixed(1)) : 0,
    count: b.count,
  }));

  // Week-over-week mood delta
  const today = startOfDay(new Date());
  const thisWeekStart = format(subDays(today, 6), 'yyyy-MM-dd');
  const prevWeekStart = format(subDays(today, 13), 'yyyy-MM-dd');
  const prevWeekEnd = format(subDays(today, 7), 'yyyy-MM-dd');
  const todayStr = format(today, 'yyyy-MM-dd');

  const thisWeekMoods = moods.filter((m) => m.date >= thisWeekStart && m.date <= todayStr);
  const prevWeekMoods = moods.filter((m) => m.date >= prevWeekStart && m.date <= prevWeekEnd);
  const thisWeekAvg = thisWeekMoods.length > 0
    ? thisWeekMoods.reduce((s, m) => s + (Number(m.score) || 0), 0) / thisWeekMoods.length
    : null;
  const prevWeekAvg = prevWeekMoods.length > 0
    ? prevWeekMoods.reduce((s, m) => s + (Number(m.score) || 0), 0) / prevWeekMoods.length
    : null;
  const wowDelta = thisWeekAvg !== null && prevWeekAvg !== null
    ? Number((thisWeekAvg - prevWeekAvg).toFixed(2))
    : null;

  // Mood by Life Area (correlate day's average mood with scheduled event sections, including recurring events)
  const dayMoodMap = {};
  moods.forEach((m) => {
    if (!m.date) return;
    if (!dayMoodMap[m.date]) dayMoodMap[m.date] = { total: 0, count: 0 };
    dayMoodMap[m.date].total += Number(m.score) || 0;
    dayMoodMap[m.date].count += 1;
  });
  const moodDates = Object.keys(dayMoodMap).sort();
  const expandedMoodEvents =
    moodDates.length > 0
      ? expandEventsForRange(events, moodDates[0], moodDates[moodDates.length - 1])
      : [];
  const sectionMoodMap = {};
  expandedMoodEvents.forEach((ev) => {
    if (!ev.date || !dayMoodMap[ev.date]) return;
    const secId = resolveSectionId(ev.section);
    const dayAvg = dayMoodMap[ev.date].total / dayMoodMap[ev.date].count;
    if (!sectionMoodMap[secId]) sectionMoodMap[secId] = { total: 0, count: 0 };
    sectionMoodMap[secId].total += dayAvg;
    sectionMoodMap[secId].count += 1;
  });
  const visibleNotes = notes.filter((n) => !isSealedCapsule(n) && !n.archived);
  const moodBySection = SECTION_KEYS.map((s) => {
    const b = sectionMoodMap[s.id];
    return {
      ...s,
      label: t(`sections.${s.key}`),
      avg: b && b.count > 0 ? Number((b.total / b.count).toFixed(1)) : null,
      count: b ? b.count : 0,
    };
  }).filter((s) => s.avg !== null);

  // Habits summary
  const bestStreak = habits.reduce(
    (max, h) => Math.max(max, calculateHabitStreak(h.completedDates || [])),
    0
  );

  return (
    <>
      <div className="space-y-6">
        {/* Top Statistics Cards — flat tonal row with tabular numerals */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
            <div className="flex items-center space-x-2 text-slate-400 text-[11px] font-medium uppercase tracking-wider mb-1.5">
              <Smile className="w-3.5 h-3.5 text-sky-400 flex-shrink-0" strokeWidth={1.6} />
              <span className="min-w-0 truncate">{t('stats.moodLogsCount')}</span>
            </div>
            <div className="text-2xl font-semibold tabular-nums text-white">{moods.length}</div>
            <div className="text-[11px] text-slate-500 mt-1">{t('stats.structure3x')}</div>
          </div>

          <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
            <div className="flex items-center space-x-2 text-slate-400 text-[11px] font-medium uppercase tracking-wider mb-1.5">
              <Calendar className="w-3.5 h-3.5 text-sky-400 flex-shrink-0" strokeWidth={1.6} />
              <span className="min-w-0 truncate">{t('stats.calendarEventsCount')}</span>
            </div>
            <div className="text-2xl font-semibold tabular-nums text-white">{events.length}</div>
            <div className="text-[11px] text-slate-500 mt-1">{t('stats.plannedCompleted')}</div>
          </div>

          <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
            <div className="flex items-center space-x-2 text-slate-400 text-[11px] font-medium uppercase tracking-wider mb-1.5">
              <Target className="w-3.5 h-3.5 text-sky-400 flex-shrink-0" strokeWidth={1.6} />
              <span className="min-w-0 truncate">{t('stats.goalsRate')}</span>
            </div>
            <div className="text-2xl font-semibold tabular-nums text-white">{goalSuccessRate}%</div>
            <div className="text-[11px] tabular-nums text-slate-500 mt-1">{completedGoals}/{goals.length} {t('stats.achieved')}</div>
          </div>

          <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
            <div className="flex items-center space-x-2 text-slate-400 text-[11px] font-medium uppercase tracking-wider mb-1.5">
              <Sparkles className="w-3.5 h-3.5 text-sky-400 flex-shrink-0" strokeWidth={1.6} />
              <span className="min-w-0 truncate">{t('stats.savedMemories')}</span>
            </div>
            <div className="text-2xl font-semibold tabular-nums text-white">{visibleNotes.length + media.length}</div>
            <div className="text-[11px] tabular-nums text-slate-500 mt-1">
              {visibleNotes.length} {t('backup.notes').toLowerCase()} · {media.length} {t('backup.photos').toLowerCase()}
            </div>
          </div>
        </div>

        {/* Main Interactive Mood Curve Diagram (populates Right Inspector Pane on click) */}
        <MoodCurveDiagram
          moods={moods}
          events={events}
          habits={habits}
          onSelectDay={(dateStr) => {
            if (onInspectDay) onInspectDay(dateStr);
            else runWithViewTransition(() => setInspectedDate(dateStr));
          }}
        />

        {/* Deterministic On-Device Correlation Engine */}
        <OnDeviceInsightsCard
          moods={moods}
          events={events}
          habits={habits}
          settings={settings}
        />

        {onOpenWeeklyReview && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onOpenWeeklyReview}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800/70 text-slate-200 text-xs font-medium transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-400" strokeWidth={1.6} />
              <span>{t('weeklyReview.openBtn')}</span>
            </button>
          </div>
        )}

        {/* Two Column Grid: Section Balance & Uplifting Activities */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Life Section Balance */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center space-x-2">
              <Layers className="w-4 h-4 text-sky-400" strokeWidth={1.6} />
              <h3 className="text-sm font-semibold tracking-tight text-white">{t('stats.sectionBalance')}</h3>
            </div>
            <p className="text-xs text-slate-400">
              {t('stats.sectionBalanceSub')}
            </p>

            <div className="space-y-3 pt-1">
              {sectionCounts.map(s => (
                <div key={s.id} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-slate-300">{s.label}</span>
                    <span className="font-mono tabular-nums text-slate-400">{s.count} ({s.pct}%)</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div 
                      className={`h-full ${s.color} transition-all duration-300`} 
                      style={{ width: `${s.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Mood Catalysts */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-sky-400" strokeWidth={1.6} />
              <h3 className="text-sm font-semibold tracking-tight text-white">{t('stats.topCatalysts')}</h3>
            </div>
            <p className="text-xs text-slate-400">
              {t('stats.topCatalystsSub')}
            </p>

            {rankedActivities.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500">
                {t('stats.moreLogsNeeded')}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {rankedActivities.map(item => (
                  <div key={item.id} className="p-3 bg-slate-950/50 border border-slate-800 rounded-lg flex items-center justify-between">
                    <div className="flex items-center space-x-2 min-w-0">
                      <span className="text-base flex-shrink-0">{item.tag?.emoji || '·'}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-white truncate">{item.label}</div>
                        <div className="text-[10px] tabular-nums text-slate-500">{item.count} {t('stats.timesLogged')}</div>
                      </div>
                    </div>
                    <div className="text-xs font-mono tabular-nums font-medium text-emerald-400 flex-shrink-0 ml-2">
                      {item.avg}/5
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Deeper Insights: Day-of-Week Averages, Week-over-Week Trend & Mood by Life Area */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Day of Week Mood Averages */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center space-x-2">
              <TrendingUp className="w-4 h-4 text-sky-400" strokeWidth={1.6} />
              <h3 className="text-sm font-semibold tracking-tight text-white">
                {t('statsExtra.byDow')}
              </h3>
            </div>
            <div className="grid grid-cols-7 gap-1.5 items-end h-32 pt-2">
              {dowStats.map((d) => {
                const heightPct = d.avg > 0 ? Math.max(12, Math.round((d.avg / 5) * 100)) : 4;
                return (
                  <div key={d.label} className="flex flex-col items-center gap-1 h-full justify-end">
                    <span className="text-[10px] font-mono tabular-nums text-slate-400">
                      {d.avg > 0 ? d.avg : '—'}
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-sm transition-all ${d.avg >= 4 ? 'bg-emerald-500' : d.avg >= 3 ? 'bg-slate-500' : d.avg > 0 ? 'bg-amber-500' : 'bg-slate-800'}`}
                        style={{ height: `${heightPct}%` }}
                        title={`${d.label}: ${d.avg || 0}/5 (${d.count})`}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500">{d.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mood by Life Area */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center space-x-2">
              <Smile className="w-4 h-4 text-sky-400" strokeWidth={1.6} />
              <h3 className="text-sm font-semibold tracking-tight text-white">
                {t('statsExtra.bySection')}
              </h3>
            </div>
            {moodBySection.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                {t('stats.moreLogsNeeded')}
              </p>
            ) : (
              <div className="space-y-2.5">
                {moodBySection.map((s) => (
                  <div key={s.id} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${s.color}`} />
                      <span className="text-slate-300 truncate">{s.label}</span>
                    </div>
                    <span className="font-mono tabular-nums font-medium text-white">{s.avg}/5</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Week-over-Week Trend & Habit Streak */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center space-x-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                <TrendingUp className="w-3.5 h-3.5 text-sky-400" strokeWidth={1.6} />
                <span>{t('statsExtra.wow')}</span>
              </div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-white">
                {thisWeekAvg !== null ? `${thisWeekAvg.toFixed(1)}/5` : '—'}
              </div>
              <p className="text-xs text-slate-400">
                {wowDelta !== null ? (
                  <>
                    <span className={`font-mono tabular-nums font-medium ${wowDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {wowDelta >= 0 ? `+${wowDelta}` : wowDelta}
                    </span>{' '}
                    {t('statsExtra.vsPrevWeek')}
                  </>
                ) : (
                  t('statsExtra.moreDaysCompare')
                )}
              </p>
            </div>

            <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Flame className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.6} />
                <span>{t('statsExtra.bestStreak')}</span>
              </div>
              <span className="text-lg font-mono tabular-nums font-semibold text-white">{bestStreak}d</span>
            </div>
          </div>
        </div>
        {/* Richer Insights: Year Heatmap, Energizers vs Drains, Lag Correlation, Monthly Wrapped */}
        <InsightsExtras
          moods={moods}
          events={events}
          goals={goals}
          notes={notes}
          media={media}
          onSelectDay={(dateStr) => {
            if (onInspectDay) onInspectDay(dateStr);
            else setInspectedDate(dateStr);
          }}
        />
      </div>

      {/* Side Drawer for Inspected Day */}
      <DayDetailDrawer
        dateStr={inspectedDate}
        onClose={() => setInspectedDate(null)}
        moods={moods}
        events={events}
        goals={goals}
        notes={notes}
        media={media}
      />
    </>
  );
}

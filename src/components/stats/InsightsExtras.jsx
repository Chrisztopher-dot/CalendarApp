import React, { useMemo } from 'react';
import { format, startOfYear, endOfYear, eachDayOfInterval, getDay } from 'date-fns';
import {
  Flame,
  TrendingUp,
  TrendingDown,
  Sparkles,
  Calendar,
  BookOpen,
  Target,
  Sun,
} from 'lucide-react';
import { ACTIVITY_TAGS } from '../../data/moodConstants.js';
import { getDaylightInfo } from '../../data/swedishCalendarExtras.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { capitalizeFirst, isSealedCapsule, translateOrFallback } from '../../utils/formatters.js';

function moodCellColor(avg) {
  if (avg === null) return 'bg-slate-800/70';
  if (avg >= 4.3) return 'bg-emerald-400';
  if (avg >= 3.6) return 'bg-emerald-600';
  if (avg >= 2.8) return 'bg-amber-500';
  if (avg >= 2.0) return 'bg-orange-500';
  return 'bg-rose-500';
}

export default function InsightsExtras({
  moods = [],
  goals = [],
  notes = [],
  media = [],
  onSelectDay,
}) {
  const { t, lang, dateLocale } = useLanguage();
  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentMonthKey = format(now, 'yyyy-MM');

  // Build daily mood average map
  const dailyMoodMap = useMemo(() => {
    const map = {};
    moods.forEach((m) => {
      if (!m?.date) return;
      if (!map[m.date]) map[m.date] = { total: 0, count: 0 };
      map[m.date].total += Number(m.score) || 0;
      map[m.date].count += 1;
    });
    const avg = {};
    Object.entries(map).forEach(([d, v]) => {
      avg[d] = Number((v.total / v.count).toFixed(2));
    });
    return avg;
  }, [moods]);

  // 1. Year heatmap days
  const yearDays = useMemo(() => {
    return eachDayOfInterval({
      start: startOfYear(new Date(currentYear, 0, 1)),
      end: endOfYear(new Date(currentYear, 11, 31)),
    });
  }, [currentYear]);

  // 2. Energy Drain vs. Energizer delta relative to user's baseline
  const { energizers, drains, baseline } = useMemo(() => {
    const allScores = moods.map((m) => Number(m.score) || 0).filter((s) => s > 0);
    const base = allScores.length > 0 ? allScores.reduce((a, b) => a + b, 0) / allScores.length : 0;
    const buckets = {};
    moods.forEach((m) => {
      (m.activities || []).forEach((act) => {
        if (!buckets[act]) buckets[act] = { total: 0, count: 0 };
        buckets[act].total += Number(m.score) || 0;
        buckets[act].count += 1;
      });
    });

    const rows = Object.entries(buckets)
      .filter(([, b]) => b.count >= 1)
      .map(([id, b]) => {
        const avg = b.total / b.count;
        const delta = Number((avg - base).toFixed(2));
        const tag = ACTIVITY_TAGS.find((item) => item.id === id);
        return {
          id,
          emoji: tag?.emoji || '✨',
          label: translateOrFallback(t, `mood.activities.${id}`, tag?.label || id),
          avg: Number(avg.toFixed(1)),
          delta,
          count: b.count,
        };
      });

    return {
      baseline: Number(base.toFixed(2)),
      energizers: [...rows].filter((r) => r.delta >= 0).sort((a, b) => b.delta - a.delta).slice(0, 4),
      drains: [...rows].filter((r) => r.delta < 0).sort((a, b) => a.delta - b.delta).slice(0, 4),
    };
  }, [moods, t]);

  // 3. Morning -> Evening Lag Correlation
  const lagInsights = useMemo(() => {
    const byDate = {};
    moods.forEach((m) => {
      if (!m?.date || !m?.slot) return;
      if (!byDate[m.date]) byDate[m.date] = {};
      byDate[m.date][m.slot] = m;
    });

    const allEvening = Object.values(byDate)
      .map((d) => d.evening?.score)
      .filter((s) => typeof s === 'number');
    const eveningBase = allEvening.length > 0 ? allEvening.reduce((a, b) => a + b, 0) / allEvening.length : null;
    if (eveningBase === null) return [];

    const byAct = {};
    Object.values(byDate).forEach((d) => {
      if (!d.morning || !d.evening) return;
      (d.morning.activities || []).forEach((act) => {
        if (!byAct[act]) byAct[act] = { total: 0, count: 0 };
        byAct[act].total += Number(d.evening.score) || 0;
        byAct[act].count += 1;
      });
    });

    return Object.entries(byAct)
      .map(([id, b]) => {
        const delta = Number((b.total / b.count - eveningBase).toFixed(2));
        const tag = ACTIVITY_TAGS.find((item) => item.id === id);
        return {
          id,
          emoji: tag?.emoji || '✨',
          label: translateOrFallback(t, `mood.activities.${id}`, tag?.label || id),
          delta,
          count: b.count,
        };
      })
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 3);
  }, [moods, t]);

  // 4. Monthly "Wrapped" Summary for current month
  const wrapped = useMemo(() => {
    const mMoods = moods.filter((m) => (m.date || '').startsWith(currentMonthKey));
    const mNotes = notes.filter((n) => !isSealedCapsule(n) && (n.date || '').startsWith(currentMonthKey));
    const mMedia = media.filter((m) => (m.date || '').startsWith(currentMonthKey)).slice(0, 4);
    const completedGoals = goals.filter((g) => {
      if (!g.completed) return false;
      const dateRef = g.updatedAt || g.targetDate || g.createdAt || '';
      return String(dateRef).startsWith(currentMonthKey);
    }).length;

    const actCounts = {};
    mMoods.forEach((m) => {
      (m.activities || []).forEach((act) => {
        actCounts[act] = (actCounts[act] || 0) + 1;
      });
    });
    const topActEntry = Object.entries(actCounts).sort((a, b) => b[1] - a[1])[0];
    const topTag = topActEntry ? ACTIVITY_TAGS.find((item) => item.id === topActEntry[0]) : null;

    let bestDay = null;
    let bestScore = -1;
    Object.entries(dailyMoodMap).forEach(([d, avg]) => {
      if (d.startsWith(currentMonthKey) && avg > bestScore) {
        bestScore = avg;
        bestDay = d;
      }
    });

    return {
      monthLabel: capitalizeFirst(format(now, 'MMMM yyyy', { locale: dateLocale })),
      moodCount: mMoods.length,
      noteCount: mNotes.length,
      completedGoals,
      bestDay,
      bestScore: bestScore > 0 ? bestScore.toFixed(1) : null,
      topActivity: topActEntry
        ? `${topTag?.emoji || '✨'} ${translateOrFallback(t, `mood.activities.${topActEntry[0]}`, topTag?.label || topActEntry[0])} (${topActEntry[1]}×)`
        : '—',
      photos: mMedia,
    };
  }, [moods, notes, media, goals, currentMonthKey, dailyMoodMap, t, dateLocale, now]);

  const daylightToday = getDaylightInfo(now, 'stockholm');
  const firstDayOffset = (getDay(yearDays[0]) + 6) % 7;

  return (
    <div className="space-y-6">
      {/* Year Mood Heatmap */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" />
              <span>{lang === 'sv' ? `Humör-heatmap ${currentYear}` : `Mood Heatmap ${currentYear}`}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {lang === 'sv' ? 'Klicka på en ruta för att inspektera dagen.' : 'Click any day square to inspect that day.'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
            <span>{lang === 'sv' ? 'Lågt' : 'Low'}</span>
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
            <span>{lang === 'sv' ? 'Högt' : 'High'}</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="grid grid-flow-col grid-rows-7 gap-1 min-w-[700px]">
            {Array.from({ length: firstDayOffset }).map((_, i) => (
              <div key={`pad-${i}`} className="w-3 h-3" />
            ))}
            {yearDays.map((day) => {
              const dateStr = format(day, 'yyyy-MM-dd');
              const avg = dailyMoodMap[dateStr] ?? null;
              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => onSelectDay?.(dateStr)}
                  title={avg !== null ? `${dateStr}: ★ ${avg}/5` : dateStr}
                  className={`w-3 h-3 rounded-sm transition hover:ring-2 hover:ring-white/60 ${moodCellColor(avg)}`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Energizers vs Energy Drains + Lag Correlation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-400" />
              <span>{lang === 'sv' ? 'Energigivare vs. energitjuvar' : 'Energizers vs. Energy Drains'}</span>
            </h3>
            <span className="text-[11px] text-slate-500">
              {lang === 'sv' ? 'Baslinje:' : 'Baseline:'} ★ {baseline || '—'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase text-emerald-400 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{lang === 'sv' ? 'Lyfter humöret' : 'Boosts Mood'}</span>
              </div>
              {energizers.length === 0 ? (
                <p className="text-xs text-slate-500">—</p>
              ) : (
                energizers.map((item) => (
                  <div key={item.id} className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between text-xs">
                    <span className="truncate">{item.emoji} {item.label}</span>
                    <span className="font-bold text-emerald-400 ml-2">+{item.delta}</span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase text-rose-400 flex items-center gap-1">
                <TrendingDown className="w-3.5 h-3.5" />
                <span>{lang === 'sv' ? 'Drar ner humöret' : 'Drains Mood'}</span>
              </div>
              {drains.length === 0 ? (
                <p className="text-xs text-slate-500">—</p>
              ) : (
                drains.map((item) => (
                  <div key={item.id} className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between text-xs">
                    <span className="truncate">{item.emoji} {item.label}</span>
                    <span className="font-bold text-rose-400 ml-2">{item.delta}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {lagInsights.length > 0 && (
            <div className="pt-3 border-t border-slate-800 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase text-cyan-400">
                {lang === 'sv' ? 'Morgon → kväll effekt' : 'Morning → Evening Impact'}
              </div>
              {lagInsights.map((ins) => (
                <p key={ins.id} className="text-xs text-slate-300">
                  {ins.emoji} <strong>{ins.label}</strong>{' '}
                  {lang === 'sv' ? 'på morgonen → kvällshumör ' : 'in the morning → evening mood '}
                  <span className={ins.delta >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                    {ins.delta >= 0 ? `+${ins.delta}` : ins.delta}
                  </span>
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Monthly "Wrapped" Recap Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <span>{lang === 'sv' ? `Månadens sammanfattning` : `Monthly Wrapped`}</span>
            </h3>
            <span className="text-[11px] text-slate-400 capitalize">{wrapped.monthLabel}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="text-[10px] uppercase text-slate-500">{lang === 'sv' ? 'Bästa dagen' : 'Best Mood Day'}</div>
              <div className="font-bold text-white mt-0.5">{wrapped.bestDay || '—'}</div>
              {wrapped.bestScore && <div className="text-emerald-400 text-[11px]">★ {wrapped.bestScore} / 5</div>}
            </div>
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="text-[10px] uppercase text-slate-500">{lang === 'sv' ? 'Toppaktivitet' : 'Top Activity'}</div>
              <div className="font-bold text-white mt-0.5 truncate">{wrapped.topActivity}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <div>
                <div className="font-bold text-white">{wrapped.completedGoals}</div>
                <div className="text-[10px] text-slate-500">
                  {lang === 'sv'
                    ? (wrapped.completedGoals === 1 ? 'avklarat mål' : 'avklarade mål')
                    : (wrapped.completedGoals === 1 ? 'goal completed' : 'goals completed')}
                </div>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-blue-400 flex-shrink-0" />
              <div>
                <div className="font-bold text-white">{wrapped.noteCount}</div>
                <div className="text-[10px] text-slate-500">
                  {lang === 'sv'
                    ? (wrapped.noteCount === 1 ? 'dagboksanteckning' : 'dagboksanteckningar')
                    : (wrapped.noteCount === 1 ? 'journal entry' : 'journal entries')}
                </div>
              </div>
            </div>
          </div>

          {wrapped.photos.length > 0 && (
            <div className="grid grid-cols-4 gap-2 pt-1">
              {wrapped.photos.map((p) => (
                <img
                  key={p.id}
                  src={p.thumbnailUrl || p.dataUrl}
                  alt={p.title}
                  className="w-full h-14 object-cover rounded-lg border border-slate-800"
                />
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span>{daylightToday.city}: {daylightToday.sunrise}–{daylightToday.sunset}</span>
            </span>
            <span className="font-semibold text-amber-300">{daylightToday.daylightLabel}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

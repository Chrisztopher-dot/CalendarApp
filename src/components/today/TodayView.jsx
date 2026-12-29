import React, { useState, useEffect, useMemo } from 'react';
import { format } from 'date-fns';
import {
  Sun,
  Sunset,
  Moon,
  Timer,
  CheckCircle2,
  Circle,
  Flame,
  Smile,
  Mic,
  Target,
  History,
  ArrowRight,
  Plus,
  Calendar,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import { createItem, updateItem, deleteItem } from '../../services/storage.js';
import { expandEventsForRange } from '../../utils/recurrence.js';
import {
  calculateDailyEnergyBudget,
  resolveEnergyCapacity,
} from '../../services/energyBudget.js';
import { capitalizeFirst, getSectionLabel } from '../../utils/formatters.js';
import { MOOD_LEVELS } from '../../data/moodConstants.js';
import { calculateHabitStreak } from '../habits/HabitsCard.jsx';
import EnergyBudgetBar from '../dashboard/EnergyBudgetBar.jsx';

function getActiveSlot(hour) {
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

function timeToMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return 0;
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export default function TodayView({
  userData,
  currentUser,
  userEmail,
  onOpenMoodCheckIn,
  onOpenRitual,
  onStartPomodoro,
  onOpenQuickCapture,
  onOpenQuickEvent,
  setActiveTab,
}) {
  const { t, dateLocale } = useLanguage();
  const { daylight } = useTheme();
  const { toast } = useFeedback();

  const [now, setNow] = useState(() => new Date());
  const [quickHabitTitle, setQuickHabitTitle] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const todayStr = format(now, 'yyyy-MM-dd');
  const todayMMDD = format(now, 'MM-dd');
  const currentYear = now.getFullYear();
  const currentHour = now.getHours();
  const currentMinutes = currentHour * 60 + now.getMinutes();
  const nowLabel = `${String(currentHour).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const events = useMemo(() => userData?.events || [], [userData?.events]);
  const moods = useMemo(() => userData?.moods || [], [userData?.moods]);
  const goals = useMemo(() => userData?.goals || [], [userData?.goals]);
  const habits = useMemo(() => userData?.habits || [], [userData?.habits]);
  const notes = useMemo(() => userData?.notes || [], [userData?.notes]);
  const media = useMemo(() => userData?.media || [], [userData?.media]);
  const settings = userData?.settings || {};

  const greeting =
    currentHour < 12
      ? t('dashboard.greetingMorning')
      : currentHour < 18
      ? t('dashboard.greetingAfternoon')
      : t('dashboard.greetingEvening');

  const isMorningMode = currentHour < 15;
  const solarText = daylight?.sunset
    ? `${t('ia.sunsetLabel')} ${daylight.sunset}`
    : daylight?.sunrise
    ? `${t('ia.sunriseLabel')} ${daylight.sunrise}`
    : '';

  const todayEvents = useMemo(
    () =>
      expandEventsForRange(events, todayStr, todayStr).sort((a, b) =>
        String(a.startTime || '00:00').localeCompare(String(b.startTime || '00:00'))
      ),
    [events, todayStr]
  );

  const capacity = resolveEnergyCapacity(settings);
  const dailyBudget = useMemo(
    () => calculateDailyEnergyBudget(todayEvents, capacity, todayStr),
    [todayEvents, capacity, todayStr]
  );

  // Active slot Mood Check-in
  const activeSlot = getActiveSlot(currentHour);
  const activeMoodEntry = moods.find((m) => m.date === todayStr && m.slot === activeSlot) || null;
  const activeMoodMeta = activeMoodEntry
    ? MOOD_LEVELS.find((l) => l.score === activeMoodEntry.score)
    : null;

  // Most important active weekly goal (falls back to highest-priority active goal)
  const topGoal = useMemo(() => {
    const active = goals.filter((g) => !g.completed);
    const weekly = active.filter((g) => g.period === 'weekly');
    const pool = weekly.length > 0 ? weekly : active;
    return pool.sort((a, b) => (b.progress || 0) - (a.progress || 0))[0] || null;
  }, [goals]);

  // On This Day memory (same MM-DD in a previous year, excluding sealed letters)
  const onThisDayMemory = useMemo(() => {
    const pastNote = notes.find(
      (n) => !n.archived && !n.unlockDate && n?.date?.slice(5) === todayMMDD && Number(n.date.slice(0, 4)) < currentYear
    );
    if (pastNote) return { type: 'note', date: pastNote.date, title: pastNote.title, body: pastNote.content };
    const pastMood = moods.find(
      (m) => m?.date?.slice(5) === todayMMDD && Number(m.date.slice(0, 4)) < currentYear
    );
    if (pastMood) return { type: 'mood', date: pastMood.date, score: pastMood.score, note: pastMood.note };
    const pastPhoto = media.find(
      (p) => p?.date?.slice(5) === todayMMDD && Number(p.date.slice(0, 4)) < currentYear
    );
    if (pastPhoto) return { type: 'media', date: pastPhoto.date, title: pastPhoto.title };
    return null;
  }, [notes, moods, media, todayMMDD, currentYear]);

  const handleToggleHabit = (habit) => {
    const dates = Array.isArray(habit.completedDates) ? habit.completedDates : [];
    const done = dates.includes(todayStr);
    const nextDates = done ? dates.filter((d) => d !== todayStr) : [...dates, todayStr];
    updateItem(userEmail, 'habits', habit.id, { completedDates: nextDates });
    toast(
      done ? t('ia.habitUnchecked', { title: habit.title }) : t('ia.habitChecked', { title: habit.title }),
      'info',
      5000,
      {
        label: t('common.undo'),
        onClick: () => updateItem(userEmail, 'habits', habit.id, { completedDates: dates }),
      }
    );
  };

  const handleAddHabit = (e) => {
    e.preventDefault();
    const title = quickHabitTitle.trim();
    if (!title || !userEmail) return;
    createItem(userEmail, 'habits', { title, completedDates: [] });
    setQuickHabitTitle('');
  };

  const handleDeleteHabit = (habit) => {
    if (!userEmail || !habit?.id) return;
    const snapshot = { ...habit };
    deleteItem(userEmail, 'habits', habit.id);
    toast(`${t('common.remove')}: ${habit.title}`, 'info', 5000, {
      label: t('common.undo'),
      onClick: () => createItem(userEmail, 'habits', snapshot),
    });
  };

  // Compute where to place the subtle "Now" indicator line along the vertical timeline
  const nowInsertIndex = useMemo(() => {
    const idx = todayEvents.findIndex((ev) => timeToMinutes(ev.startTime || '00:00') > currentMinutes);
    return idx === -1 ? todayEvents.length : idx;
  }, [todayEvents, currentMinutes]);

  const dateLine = capitalizeFirst(format(now, 'EEEE d MMM', { locale: dateLocale }));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Tier 1: Open typographic status header (no floating card wrapper) */}
      <header className="pb-5 border-b border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
              <span className="font-mono tabular-nums text-slate-300">{dateLine}</span>
              {solarText && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-amber-400">
                    {isMorningMode ? <Sun className="w-3.5 h-3.5" strokeWidth={1.6} /> : <Sunset className="w-3.5 h-3.5" strokeWidth={1.6} />}
                    <span>{solarText}</span>
                  </span>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-white">
              {greeting}, {currentUser?.name?.split(' ')[0] || t('app.user')}
            </h1>
            {settings?.dailyFocus?.[todayStr] && (
              <p className="text-xs text-slate-400 break-words">
                {t('ritual.focusLabel')}: <span className="text-slate-200 font-medium">{settings.dailyFocus[todayStr]}</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenRitual?.(isMorningMode ? 'morning' : 'evening')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 border border-slate-800 text-slate-200 hover:bg-slate-800/70 transition"
            >
              {isMorningMode ? <Sun className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.6} /> : <Moon className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.6} />}
              <span>{isMorningMode ? t('ritual.morningBtn') : t('ritual.eveningBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickEvent?.()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white transition"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{t('calendar.newEvent')}</span>
            </button>
          </div>
        </div>

        {/* Compact Energy Budget meter inline */}
        <div className="max-w-sm">
          <EnergyBudgetBar budget={dailyBudget} compact />
        </div>
      </header>

      {/* Tier 2: 2-Column Main Content (Action Timeline left, Active Mood Check-in right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (8 cols): Vertical Timeline + Habits */}
        <div className="lg:col-span-8 min-w-0 space-y-6">
          {/* Today's Vertical Timeline */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold tracking-tight text-white">{t('dashboard.todaySchedule')}</h2>
              <button
                type="button"
                onClick={() => setActiveTab('calendar')}
                className="text-xs text-slate-400 hover:text-sky-400 inline-flex items-center gap-1 transition"
              >
                <span>{t('dashboard.openCalendar')}</span>
                <ArrowRight className="w-3 h-3" strokeWidth={1.6} />
              </button>
            </div>

            {todayEvents.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-xl border border-dashed border-slate-800 space-y-3">
                <Calendar className="w-5 h-5 text-slate-600 mx-auto" strokeWidth={1.4} />
                <p className="text-xs text-slate-500">{t('dashboard.noEventsToday')}</p>
                <button
                  type="button"
                  onClick={() => onOpenQuickEvent?.()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-800 hover:bg-slate-800/60 text-slate-300 transition"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>{t('dashboard.addEventQuick')}</span>
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-900 border border-slate-800 divide-y divide-slate-800/80 overflow-hidden">
                {todayEvents.map((ev, idx) => {
                  const isPast = ev.endTime ? timeToMinutes(ev.endTime) < currentMinutes : false;
                  const energyDot =
                    ev.energy === 'draining'
                      ? 'bg-rose-400'
                      : ev.energy === 'energizing'
                      ? 'bg-emerald-400'
                      : 'bg-slate-600';
                  return (
                    <React.Fragment key={ev.id}>
                      {idx === nowInsertIndex && (
                        <div className="flex items-center gap-2.5 px-4 py-1.5 bg-slate-950/40" aria-label={`Current time ${nowLabel}`}>
                          <span className="text-[10px] font-mono tabular-nums font-medium text-sky-400 w-11 text-right flex-shrink-0">
                            {nowLabel}
                          </span>
                          <div className="w-1.5 h-1.5 rounded-full bg-sky-400 flex-shrink-0" />
                          <div className="flex-1 h-px bg-sky-400/50" />
                        </div>
                      )}
                      <div
                        className={`flex items-center gap-3.5 px-4 py-3 transition hover:bg-slate-800/35 ${
                          isPast ? 'opacity-55' : ''
                        }`}
                      >
                        <div className="w-11 text-right flex-shrink-0">
                          <div className="text-xs font-mono tabular-nums font-medium text-slate-200">{ev.startTime || '—'}</div>
                          {ev.endTime && <div className="text-[10px] font-mono tabular-nums text-slate-500">{ev.endTime}</div>}
                        </div>
                        <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${energyDot}`} title={t(`energy.${ev.energy || 'neutral'}`)} />
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-medium text-white truncate">{ev.title}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-slate-500">
                            <span>{getSectionLabel(ev.section, t)}</span>
                            <span>·</span>
                            <span>{t(`energy.${ev.energy || 'neutral'}`)}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onStartPomodoro?.({ title: ev.title, section: ev.section || 'Work' })}
                          title={t('focusTimer.startBtnTitle')}
                          aria-label={t('focusTimer.startBtnTitle')}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-sky-400 hover:bg-slate-800/60 transition flex-shrink-0"
                        >
                          <Timer className="w-3.5 h-3.5" strokeWidth={1.6} />
                        </button>
                      </div>
                    </React.Fragment>
                  );
                })}
                {nowInsertIndex === todayEvents.length && (
                  <div className="flex items-center gap-2.5 px-4 py-1.5 bg-slate-950/40" aria-label={`Current time ${nowLabel}`}>
                    <span className="text-[10px] font-mono tabular-nums font-medium text-sky-400 w-11 text-right flex-shrink-0">
                      {nowLabel}
                    </span>
                    <div className="w-1.5 h-1.5 rounded-full bg-sky-400 flex-shrink-0" />
                    <div className="flex-1 h-px bg-sky-400/50" />
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Compact Daily Habits Checklist (hairline rows, no nested boxes) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.6} />
                <h2 className="text-[13px] font-semibold tracking-tight text-white">{t('habits.title')}</h2>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                {habits.filter((h) => (h.completedDates || []).includes(todayStr)).length}/{habits.length} {t('habits.today')}
              </span>
            </div>

            <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden divide-y divide-slate-800/80">
              {habits.map((habit) => {
                const done = (habit.completedDates || []).includes(todayStr);
                const streak = calculateHabitStreak(habit.completedDates || []);
                return (
                  <div
                    key={habit.id}
                    className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-slate-800/30 transition group"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleHabit(habit)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-sky-400 flex-shrink-0" strokeWidth={1.75} />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-600 hover:text-sky-400 flex-shrink-0 transition" strokeWidth={1.5} />
                      )}
                      <span className={`text-[13px] truncate ${done ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                        {habit.title}
                      </span>
                    </button>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 flex items-center gap-1">
                        <Flame className="w-3 h-3 text-amber-400/80" strokeWidth={1.5} />
                        {streak}d
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteHabit(habit)}
                        aria-label={`${t('common.remove')}: ${habit.title}`}
                        title={t('common.remove')}
                        className="p-1 rounded-md text-slate-600 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-rose-400 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                );
              })}

              <form onSubmit={handleAddHabit} className="flex gap-2 p-2.5 bg-slate-950/30">
                <input
                  type="text"
                  value={quickHabitTitle}
                  onChange={(e) => setQuickHabitTitle(e.target.value)}
                  placeholder={t('habits.placeholder')}
                  className="flex-1 px-3 py-1.5 text-xs bg-slate-900 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition"
                >
                  {t('common.add')}
                </button>
              </form>
            </div>
          </section>
        </div>

        {/* Right Column (4 cols): Active Time-Slot Mood Check-in */}
        <aside className="lg:col-span-4 min-w-0 space-y-4">
          <section className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                <Smile className="w-3.5 h-3.5 text-sky-400" strokeWidth={1.6} />
                <span>{t(`mood.${activeSlot}`)}</span>
              </div>
              <span className="text-[10px] text-slate-500">{t('mood.slotLabel')}</span>
            </div>

            {activeMoodEntry ? (
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-sky-950/40 border border-sky-500/25 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xl leading-none">{activeMoodMeta?.emoji || '·'}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-sky-300">{t('dashboard.moodLogged')}</div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-400">
                        {activeMoodEntry.score}/5
                      </div>
                    </div>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-sky-400 flex-shrink-0" strokeWidth={1.75} />
                </div>

                {activeMoodEntry.note && (
                  <p className="text-xs text-slate-400 leading-relaxed px-0.5 line-clamp-3">
                    “{activeMoodEntry.note}”
                  </p>
                )}

                <div className="flex flex-col gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenMoodCheckIn?.(todayStr, activeSlot)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-800 hover:bg-slate-800/60 text-xs font-medium text-slate-200 transition"
                  >
                    <Mic className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.6} />
                    <span>{t('ia.addVoiceOrNote')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenQuickCapture?.()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800/40 transition"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>{t('ia.quickCaptureTitle')}</span>
                    <kbd className="loom-kbd ml-1">⌘J</kbd>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-400 leading-relaxed">
                  {t('ia.activeCheckinPrompt')}
                </p>
                <div className="grid grid-cols-5 gap-1.5">
                  {MOOD_LEVELS.map((lvl) => (
                    <button
                      key={lvl.score}
                      type="button"
                      onClick={() => onOpenMoodCheckIn?.(todayStr, activeSlot)}
                      title={`${lvl.score}/5`}
                      className="py-2 rounded-lg bg-slate-950/60 border border-slate-800 hover:border-sky-500/40 text-base transition"
                    >
                      {lvl.emoji}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenMoodCheckIn?.(todayStr, activeSlot)}
                  className="w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition"
                >
                  {t('dashboard.logMoodBtn')}
                </button>
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* Tier 3: Calm bottom hairline split (Top Weekly Goal + On This Day) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5 border-t border-slate-800/80">
        <section className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <Target className="w-4 h-4 text-sky-400 mt-0.5 flex-shrink-0" strokeWidth={1.6} />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                {t('ia.topWeeklyGoal')}
              </div>
              {topGoal ? (
                <>
                  <div className="text-[13px] font-medium text-white truncate">{topGoal.title}</div>
                  <div className="flex items-center gap-2.5 max-w-xs">
                    <div className="h-1 flex-1 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-sky-500"
                        style={{ width: `${topGoal.progress || 0}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">{topGoal.progress || 0}%</span>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-500">{t('dashboard.noActiveGoals')}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('goals')}
            aria-label={t('dashboard.viewAllGoals')}
            className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-slate-800/60 transition flex-shrink-0"
          >
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
          </button>
        </section>

        <section className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <History className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" strokeWidth={1.6} />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                {t('capsules.title')}
              </div>
              {onThisDayMemory ? (
                <>
                  <div className="text-[13px] font-medium text-white truncate">
                    {onThisDayMemory.type === 'mood' ? (
                      <span className="font-mono tabular-nums">
                        {onThisDayMemory.score}/5 · {onThisDayMemory.date}
                      </span>
                    ) : (
                      <>
                        {onThisDayMemory.title}{' '}
                        <span className="font-mono tabular-nums text-slate-500 text-xs">{onThisDayMemory.date}</span>
                      </>
                    )}
                  </div>
                  {(onThisDayMemory.body || onThisDayMemory.note) && (
                    <p className="text-xs text-slate-400 line-clamp-1">
                      {onThisDayMemory.body || onThisDayMemory.note}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-500">{t('capsules.empty')}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('journal')}
            aria-label={t('ia.navJournal')}
            className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-slate-800/60 transition flex-shrink-0"
          >
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
          </button>
        </section>
      </div>
    </div>
  );
}

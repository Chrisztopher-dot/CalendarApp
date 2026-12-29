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
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import { createItem, updateItem } from '../../services/storage.js';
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

  // Compute where to place the subtle "Now" indicator line along the vertical timeline
  const nowInsertIndex = useMemo(() => {
    const idx = todayEvents.findIndex((ev) => timeToMinutes(ev.startTime || '00:00') > currentMinutes);
    return idx === -1 ? todayEvents.length : idx;
  }, [todayEvents, currentMinutes]);

  const dateLine = capitalizeFirst(format(now, 'EEEE d MMM', { locale: dateLocale }));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Tier 1: Calm Top Status Bar */}
      <section className="loom-card rounded-2xl p-5 sm:p-6 bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
              <span className="font-medium text-slate-200">{dateLine}</span>
              {solarText && (
                <>
                  <span className="text-slate-600">•</span>
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    {isMorningMode ? <Sun className="w-3.5 h-3.5" /> : <Sunset className="w-3.5 h-3.5" />}
                    <span>{solarText}</span>
                  </span>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {greeting}, <span className="text-sky-400">{currentUser?.name?.split(' ')[0] || t('app.user')}</span>
            </h1>
            {settings?.dailyFocus?.[todayStr] && (
              <p className="text-xs text-slate-400 break-words">
                {t('ritual.focusLabel')}: <strong className="text-slate-200">{settings.dailyFocus[todayStr]}</strong>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenRitual?.(isMorningMode ? 'morning' : 'evening')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                isMorningMode
                  ? 'bg-amber-950/50 border-amber-500/35 text-amber-300 hover:bg-amber-900/50'
                  : 'bg-indigo-950/50 border-indigo-500/35 text-indigo-300 hover:bg-indigo-900/50'
              }`}
            >
              {isMorningMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{isMorningMode ? t('ritual.morningBtn') : t('ritual.eveningBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickEvent?.()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('calendar.newEvent')}</span>
            </button>
          </div>
        </div>

        {/* Compact Energy Budget bar */}
        <div className="pt-3 border-t border-slate-800/80 max-w-md">
          <EnergyBudgetBar budget={dailyBudget} compact />
        </div>
      </section>

      {/* Tier 2: 2-Column Main Content (Action Timeline left, Active Mood Check-in right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (8 cols): Vertical Timeline + Habits */}
        <div className="lg:col-span-8 min-w-0 space-y-5">
          {/* Today's Vertical Timeline */}
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white">{t('dashboard.todaySchedule')}</h2>
              <button
                type="button"
                onClick={() => setActiveTab('calendar')}
                className="text-xs text-sky-400 hover:text-sky-300 inline-flex items-center gap-1"
              >
                <span>{t('dashboard.openCalendar')}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {todayEvents.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-xs text-slate-500">{t('dashboard.noEventsToday')}</p>
                <button
                  type="button"
                  onClick={() => onOpenQuickEvent?.()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('dashboard.addEventQuick')}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-1">
                {todayEvents.map((ev, idx) => {
                  const isPast = ev.endTime ? timeToMinutes(ev.endTime) < currentMinutes : false;
                  const energyBadge =
                    ev.energy === 'draining'
                      ? 'bg-rose-950/60 text-rose-300 border-rose-500/30'
                      : ev.energy === 'energizing'
                      ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30'
                      : 'bg-slate-800/70 text-slate-400 border-slate-700/60';
                  return (
                    <React.Fragment key={ev.id}>
                      {idx === nowInsertIndex && (
                        <div className="flex items-center gap-2 py-1.5" aria-label={`Current time ${nowLabel}`}>
                          <span className="text-[10px] font-mono font-bold text-sky-400 w-11 text-right flex-shrink-0">
                            {nowLabel}
                          </span>
                          <div className="w-2 h-2 rounded-full bg-sky-400 flex-shrink-0" />
                          <div className="flex-1 h-px bg-sky-400/70" />
                        </div>
                      )}
                      <div
                        className={`flex items-center gap-3 p-3 rounded-xl border transition ${
                          isPast
                            ? 'bg-slate-950/30 border-slate-800/60 opacity-70'
                            : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="w-11 text-right flex-shrink-0">
                          <div className="text-xs font-mono font-semibold text-white">{ev.startTime || '—'}</div>
                          {ev.endTime && <div className="text-[10px] font-mono text-slate-500">{ev.endTime}</div>}
                        </div>
                        <div className="w-0.5 self-stretch rounded-full bg-slate-700/80 flex-shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-white truncate">{ev.title}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span className="text-[10px] text-slate-400">{getSectionLabel(ev.section, t)}</span>
                            <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded-full border ${energyBadge}`}>
                              {t(`energy.${ev.energy || 'neutral'}`)}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onStartPomodoro?.({ title: ev.title, section: ev.section || 'Work' })}
                          title={t('focusTimer.startBtnTitle')}
                          aria-label={t('focusTimer.startBtnTitle')}
                          className="p-2 rounded-lg bg-slate-900 border border-slate-800 hover:border-amber-500/40 text-amber-400 transition flex-shrink-0"
                        >
                          <Timer className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </React.Fragment>
                  );
                })}
                {nowInsertIndex === todayEvents.length && (
                  <div className="flex items-center gap-2 py-1.5" aria-label={`Current time ${nowLabel}`}>
                    <span className="text-[10px] font-mono font-bold text-sky-400 w-11 text-right flex-shrink-0">
                      {nowLabel}
                    </span>
                    <div className="w-2 h-2 rounded-full bg-sky-400 flex-shrink-0" />
                    <div className="flex-1 h-px bg-sky-400/70" />
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Compact Daily Habits Checklist (with Undo Toast) */}
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-bold text-white">{t('habits.title')}</h2>
              </div>
              <span className="text-xs text-slate-400">
                {habits.filter((h) => (h.completedDates || []).includes(todayStr)).length} / {habits.length} {t('habits.today')}
              </span>
            </div>

            <div className="space-y-1.5">
              {habits.map((habit) => {
                const done = (habit.completedDates || []).includes(todayStr);
                const streak = calculateHabitStreak(habit.completedDates || []);
                return (
                  <div
                    key={habit.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/50 border border-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleHabit(habit)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-500 hover:text-emerald-400 flex-shrink-0 transition" />
                      )}
                      <span className={`text-xs font-medium truncate ${done ? 'line-through text-slate-500' : 'text-white'}`}>
                        {habit.title}
                      </span>
                    </button>
                    <span className="text-[11px] font-semibold text-amber-300 flex items-center gap-1 flex-shrink-0">
                      <Flame className="w-3 h-3" />
                      {streak}d
                    </span>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddHabit} className="flex gap-2 pt-1">
              <input
                type="text"
                value={quickHabitTitle}
                onChange={(e) => setQuickHabitTitle(e.target.value)}
                placeholder={t('habits.placeholder')}
                className="flex-1 px-3 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition"
              >
                {t('common.add')}
              </button>
            </form>
          </section>
        </div>

        {/* Right Column (4 cols): ONLY the Active Time-Slot Mood Check-in Card */}
        <aside className="lg:col-span-4 min-w-0 space-y-4">
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                <Smile className="w-4 h-4" />
                <span>{t(`mood.${activeSlot}`)}</span>
              </div>
              <span className="text-[10px] text-slate-500">{t('mood.slotLabel')}</span>
            </div>

            {activeMoodEntry ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-emerald-950/35 border border-emerald-500/30 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-2xl">{activeMoodMeta?.emoji || '🙂'}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-emerald-300">{t('dashboard.moodLogged')}</div>
                      <div className="text-[11px] text-slate-300">
                        ★ {activeMoodEntry.score} / 5
                      </div>
                    </div>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                </div>

                {activeMoodEntry.note && (
                  <p className="text-xs text-slate-400 italic px-1 line-clamp-3">
                    “{activeMoodEntry.note}”
                  </p>
                )}

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenMoodCheckIn?.(todayStr, activeSlot)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition"
                  >
                    <Mic className="w-3.5 h-3.5 text-sky-400" />
                    <span>{t('ia.addVoiceOrNote')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenQuickCapture?.()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-800 hover:border-slate-700 text-xs text-slate-400 hover:text-white transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('ia.quickCaptureTitle')} (⌘J)</span>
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
                      className="py-2.5 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-sky-500/50 hover:scale-105 active:scale-95 text-lg transition"
                    >
                      {lvl.emoji}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenMoodCheckIn?.(todayStr, activeSlot)}
                  className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition"
                >
                  {t('dashboard.logMoodBtn')}
                </button>
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* Tier 3: Compact Bottom Row (Top Active Weekly Goal + On This Day Memory) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-emerald-950/60 border border-emerald-500/30 flex items-center justify-center text-emerald-400 flex-shrink-0">
              <Target className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {t('ia.topWeeklyGoal')}
              </div>
              {topGoal ? (
                <>
                  <div className="text-xs font-bold text-white truncate">{topGoal.title}</div>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${topGoal.progress || 0}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-400">{topGoal.progress || 0}%</span>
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
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition flex-shrink-0"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>

        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-purple-950/60 border border-purple-500/30 flex items-center justify-center text-purple-400 flex-shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {t('capsules.title')}
              </div>
              {onThisDayMemory ? (
                <>
                  <div className="text-xs font-bold text-white truncate">
                    {onThisDayMemory.type === 'mood'
                      ? `★ ${onThisDayMemory.score}/5 (${onThisDayMemory.date})`
                      : `${onThisDayMemory.title} (${onThisDayMemory.date})`}
                  </div>
                  {(onThisDayMemory.body || onThisDayMemory.note) && (
                    <p className="text-[11px] text-slate-400 line-clamp-1">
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
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition flex-shrink-0"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </div>
    </div>
  );
}

import React, { useState, useEffect, useMemo } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import {
  Sun,
  Moon,
  Timer,
  CheckCircle2,
  Circle,
  Flame,
  Target,
  History,
  ArrowRight,
  Plus,
  Calendar,
  Trash2,
  CalendarArrowUp,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { useWorkspace } from '../../contexts/WorkspaceContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import { createItem, updateItem, deleteItem } from '../../services/storage.js';
import { expandEventsForRange } from '../../utils/recurrence.js';
import {
  calculateDailyEnergyBudget,
  resolveEnergyCapacity,
} from '../../services/energyBudget.ts';
import { capitalizeFirst, getSectionLabel } from '../../utils/formatters.js';
import { calculateHabitStreak } from '../habits/HabitsCard.jsx';
import EnergyBudgetBar from '../dashboard/EnergyBudgetBar.jsx';

function timeToMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return 0;
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

const SECTION_BARS = {
  Work: 'bg-blue-400',
  Health: 'bg-emerald-400',
  Activities: 'bg-amber-400',
  Hobbies: 'bg-purple-400',
  Production: 'bg-rose-400',
};

const SECTION_TEXT = {
  Work: 'text-blue-400',
  Health: 'text-emerald-400',
  Activities: 'text-amber-400',
  Hobbies: 'text-purple-400',
  Production: 'text-rose-400',
};

function EnergyDots({ energy }) {
  const filled = energy === 'draining' ? 3 : energy === 'neutral' ? 2 : 1;
  const color = energy === 'draining' ? 'bg-rose-400' : energy === 'energizing' ? 'bg-emerald-400' : 'bg-slate-500';
  return (
    <span className="inline-flex items-center gap-0.5 flex-shrink-0" title={energy || 'neutral'}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={`w-1.5 h-1.5 rounded-full ${i <= filled ? color : 'bg-slate-800'}`} />
      ))}
    </span>
  );
}

/**
 * Editorial, edge-to-edge Today agenda workspace:
 * - Zero outer card boxes; hairline `divide-y` rows with tonal hover shifts
 * - Clicking an event populates the persistent Right Inspector Pane
 * - Hover reveals secondary actions (Start Pomodoro, Move to tomorrow, Delete)
 */
export default function TodayView({
  userData,
  currentUser,
  userEmail,
  onOpenRitual,
  onStartPomodoro,
  onOpenQuickEvent,
  setActiveTab,
}) {
  const { t, dateLocale } = useLanguage();
  const { daylight } = useTheme();
  const { openEventInspector, inspectorTarget } = useWorkspace();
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

  const topGoal = useMemo(() => {
    const active = goals.filter((g) => !g.completed);
    const weekly = active.filter((g) => g.period === 'weekly');
    const pool = weekly.length > 0 ? weekly : active;
    return pool.sort((a, b) => (b.progress || 0) - (a.progress || 0))[0] || null;
  }, [goals]);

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

  const handleMoveTomorrow = (ev, e) => {
    e.stopPropagation();
    const baseId = String(ev.originalEvent?.id || ev.id).split('__')[0];
    const master = events.find((x) => x.id === baseId);
    if (!master || (master.recurrence && master.recurrence !== 'none')) return;
    const prevDate = master.date;
    const nextDate = format(addDays(parseISO(prevDate || todayStr), 1), 'yyyy-MM-dd');
    updateItem(userEmail, 'events', baseId, { date: nextDate });
    toast(t('eventExtra.movedToast', { title: master.title, date: nextDate }), 'info', 5000, {
      label: t('common.undo'),
      onClick: () => updateItem(userEmail, 'events', baseId, { date: prevDate }),
    });
  };

  const handleDeleteEvent = (ev, e) => {
    e.stopPropagation();
    const baseId = String(ev.originalEvent?.id || ev.id).split('__')[0];
    const master = events.find((x) => x.id === baseId);
    if (!master) return;
    const snapshot = { ...master };
    deleteItem(userEmail, 'events', baseId);
    toast(t('eventExtra.deletedToast'), 'info', 5000, {
      label: t('common.undo'),
      onClick: () => createItem(userEmail, 'events', snapshot),
    });
  };

  const nowInsertIndex = useMemo(() => {
    const idx = todayEvents.findIndex((ev) => timeToMinutes(ev.startTime || '00:00') > currentMinutes);
    return idx === -1 ? todayEvents.length : idx;
  }, [todayEvents, currentMinutes]);

  const dateLine = capitalizeFirst(format(now, 'EEEE d MMM', { locale: dateLocale }));
  const selectedEventId = inspectorTarget?.kind === 'event'
    ? String(inspectorTarget.event?.originalEvent?.id || inspectorTarget.event?.id || '').split('__')[0]
    : null;

  return (
    <div className="divide-y divide-slate-800 animate-fade-in">
      {/* Editorial Top Header — edge-to-edge */}
      <section className="px-5 sm:px-8 py-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 font-mono tabular-nums">
              <span className="text-slate-300">{dateLine}</span>
              {solarText && (
                <>
                  <span>·</span>
                  <span className="text-amber-400">{solarText}</span>
                </>
              )}
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              {greeting}, {currentUser?.name?.split(' ')[0] || t('app.user')}
            </h2>
            {settings?.dailyFocus?.[todayStr] && (
              <p className="text-xs text-slate-400">
                {t('ritual.focusLabel')}: <span className="text-slate-200 font-medium">{settings.dailyFocus[todayStr]}</span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenRitual?.(isMorningMode ? 'morning' : 'evening')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition self-start sm:self-auto shadow-sm ${
              isMorningMode
                ? 'bg-gradient-to-r from-amber-500/15 to-orange-500/12 border-amber-400/30 text-amber-300 hover:from-amber-500/25 hover:to-orange-500/20'
                : 'bg-gradient-to-r from-indigo-500/15 to-purple-500/12 border-indigo-400/30 text-indigo-300 hover:from-indigo-500/25 hover:to-purple-500/20'
            }`}
          >
            {isMorningMode ? <Sun className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.75} /> : <Moon className="w-3.5 h-3.5 text-indigo-400" strokeWidth={1.75} />}
            <span>{isMorningMode ? t('ritual.morningBtn') : t('ritual.eveningBtn')}</span>
          </button>
        </div>

        {/* Friendly at-a-glance status pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-sky-500/12 border border-sky-400/25 text-sky-200 hover:bg-sky-500/20 transition"
          >
            <Calendar className="w-3 h-3 text-sky-300" strokeWidth={1.75} />
            <span className="font-mono tabular-nums">{todayEvents.length}</span>
            <span>{t('ia.navCalendar')}</span>
          </button>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/12 border border-emerald-400/25 text-emerald-200">
            <Flame className="w-3 h-3 text-emerald-300" strokeWidth={1.75} />
            <span className="font-mono tabular-nums">
              {habits.filter((h) => (h.completedDates || []).includes(todayStr)).length}/{habits.length}
            </span>
            <span>{t('habits.title')}</span>
          </span>
          {topGoal && (
            <button
              type="button"
              onClick={() => setActiveTab('goals')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-rose-500/12 border border-rose-400/25 text-rose-200 hover:bg-rose-500/20 transition max-w-[240px]"
            >
              <Target className="w-3 h-3 text-rose-300 flex-shrink-0" strokeWidth={1.75} />
              <span className="truncate">{topGoal.title}</span>
              <span className="font-mono tabular-nums flex-shrink-0">{topGoal.progress || 0}%</span>
            </button>
          )}
        </div>

        <div className="max-w-sm">
          <EnergyBudgetBar budget={dailyBudget} compact />
        </div>
      </section>

      {/* Time-Blocked Agenda List (edge-to-edge hairline rows, hover affordances) */}
      <section className="py-2">
        <div className="px-5 sm:px-8 py-2.5 flex items-center justify-between">
          <h3 className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            {t('dashboard.todaySchedule')}
          </h3>
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className="text-xs text-slate-500 hover:text-sky-400 inline-flex items-center gap-1 transition"
          >
            <span>{t('dashboard.openCalendar')}</span>
            <ArrowRight className="w-3 h-3" strokeWidth={1.5} />
          </button>
        </div>

        {todayEvents.length === 0 ? (
          <div className="px-5 sm:px-8 py-10 text-center space-y-3">
            <Calendar className="w-5 h-5 text-slate-600 mx-auto" strokeWidth={1.4} />
            <p className="text-xs text-slate-500">{t('dashboard.noEventsToday')}</p>
            <button
              type="button"
              onClick={() => onOpenQuickEvent?.()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-800 hover:bg-slate-800/50 text-slate-300 transition"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{t('dashboard.addEventQuick')}</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/60 border-t border-slate-800/60">
            {todayEvents.map((ev, idx) => {
              const baseId = String(ev.originalEvent?.id || ev.id).split('__')[0];
              const isSelected = selectedEventId === baseId;
              const isPast = ev.endTime ? timeToMinutes(ev.endTime) < currentMinutes : false;
              const isRecurring = Boolean(ev.isRecurringInstance || (ev.recurrence && ev.recurrence !== 'none'));
              return (
                <React.Fragment key={ev.id}>
                  {idx === nowInsertIndex && (
                    <div className="flex items-center gap-3 px-5 sm:px-8 py-1" aria-label={`Current time ${nowLabel}`}>
                      <span className="text-[10px] font-mono tabular-nums font-medium text-sky-400 w-11 text-right flex-shrink-0">
                        {nowLabel}
                      </span>
                      <div className="w-1.5 h-1.5 rounded-full bg-sky-400 flex-shrink-0" />
                      <div className="flex-1 h-px bg-sky-400/70" />
                    </div>
                  )}
                  <div
                    className={`flex items-center gap-3.5 px-5 sm:px-8 py-3 transition group ${
                      isSelected
                        ? 'bg-sky-500/10'
                        : 'hover:bg-sky-500/[0.04]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openEventInspector(ev)}
                      className="flex items-center gap-3.5 min-w-0 flex-1 text-left rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                    >
                      <div className="w-11 text-right flex-shrink-0 font-mono tabular-nums">
                        <div className={`text-xs font-semibold ${isPast && !isSelected ? 'text-slate-400' : 'text-slate-200'}`}>
                          {ev.startTime || '—'}
                        </div>
                        {ev.endTime && <div className="text-[10px] text-slate-400">{ev.endTime}</div>}
                      </div>

                      <div
                        className={`w-1 self-stretch min-h-[28px] rounded-full flex-shrink-0 ${SECTION_BARS[ev.section] || 'bg-sky-400'} ${isPast && !isSelected ? 'opacity-65' : ''}`}
                        aria-hidden="true"
                      />

                      <div className="min-w-0 flex-1">
                        <div className={`text-[13px] font-medium truncate ${isPast && !isSelected ? 'text-slate-300' : 'text-white'}`}>
                          {ev.title}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                          <span className={`font-medium ${SECTION_TEXT[ev.section] || 'text-slate-300'}`}>
                            {getSectionLabel(ev.section, t)}
                          </span>
                          <span>·</span>
                          <EnergyDots energy={ev.energy} />
                          <span>{t(`energy.${ev.energy || 'neutral'}`)}</span>
                        </div>
                      </div>
                    </button>

                    {/* Accessible quick actions: Focus always subtly visible, secondary on hover/focus */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onStartPomodoro?.({ title: ev.title, section: ev.section || 'Work' });
                        }}
                        title={t('workspace.startFocus25')}
                        aria-label={t('workspace.startFocus25')}
                        className="p-1.5 rounded-lg text-sky-400/80 hover:text-sky-300 hover:bg-sky-500/15 transition"
                      >
                        <Timer className="w-3.5 h-3.5" strokeWidth={1.7} />
                      </button>
                      <div className="flex items-center gap-0.5 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition">
                        {!isRecurring && (
                          <button
                            type="button"
                            onClick={(e) => handleMoveTomorrow(ev, e)}
                            title={t('workspace.moveTomorrow')}
                            aria-label={t('workspace.moveTomorrow')}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-amber-500/15 transition"
                          >
                            <CalendarArrowUp className="w-3.5 h-3.5" strokeWidth={1.6} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleDeleteEvent(ev, e)}
                          title={t('common.remove')}
                          aria-label={t('common.remove')}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                        </button>
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
            {nowInsertIndex === todayEvents.length && (
              <div className="flex items-center gap-3 px-5 sm:px-8 py-1.5" aria-label={`Current time ${nowLabel}`}>
                <span className="text-[10px] font-mono tabular-nums font-medium text-sky-400 w-11 text-right flex-shrink-0">
                  {nowLabel}
                </span>
                <div className="w-1.5 h-1.5 rounded-full bg-sky-400 flex-shrink-0" />
                <div className="flex-1 h-px bg-sky-400/70" />
              </div>
            )}
          </div>
        )}
      </section>

      {/* Habits Checklist — Hairline Rows */}
      <section className="py-2">
        <div className="px-5 sm:px-8 py-2.5 flex items-center justify-between">
          <h3 className="text-[11px] font-medium uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.5} />
            <span>{t('habits.title')}</span>
          </h3>
          <span className="text-[11px] font-mono tabular-nums text-slate-500">
            {habits.filter((h) => (h.completedDates || []).includes(todayStr)).length}/{habits.length} {t('habits.today')}
          </span>
        </div>

        <div className="divide-y divide-slate-800/60 border-t border-slate-800/60">
          {habits.map((habit) => {
            const done = (habit.completedDates || []).includes(todayStr);
            const streak = calculateHabitStreak(habit.completedDates || []);
            return (
              <div
                key={habit.id}
                className="flex items-center justify-between gap-2 px-5 sm:px-8 py-2.5 hover:bg-black/[0.025] dark:hover:bg-white/[0.03] transition group"
              >
                <button
                  type="button"
                  onClick={() => handleToggleHabit(habit)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left"
                >
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" strokeWidth={1.85} />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-500 hover:text-emerald-400 flex-shrink-0 transition" strokeWidth={1.6} />
                  )}
                  <span className={`text-[13px] truncate ${done ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                    {habit.title}
                  </span>
                </button>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-[11px] font-mono tabular-nums text-slate-500">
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

          <form onSubmit={handleAddHabit} className="flex items-center gap-2 px-5 sm:px-8 py-2.5">
            <Plus className="w-3.5 h-3.5 text-slate-600 flex-shrink-0" strokeWidth={1.5} />
            <input
              type="text"
              value={quickHabitTitle}
              onChange={(e) => setQuickHabitTitle(e.target.value)}
              placeholder={t('habits.placeholder')}
              className="flex-1 py-1 text-xs bg-transparent border-none text-white placeholder:text-slate-500 focus:outline-none"
            />
            {quickHabitTitle.trim() && (
              <button
                type="submit"
                className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
              >
                {t('common.add')}
              </button>
            )}
          </form>
        </div>
      </section>

      {/* Bottom Hairline Split: Top Weekly Goal + On This Day */}
      <section className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-800/80">
        <div className="px-5 sm:px-8 py-5 flex items-start justify-between gap-3 hover:bg-rose-500/[0.04] transition">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="p-2 rounded-xl bg-rose-500/12 border border-rose-400/20 flex-shrink-0">
              <Target className="w-4 h-4 text-rose-400" strokeWidth={1.7} />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                {t('ia.topWeeklyGoal')}
              </div>
              {topGoal ? (
                <>
                  <div className="text-[13px] font-medium text-white truncate">{topGoal.title}</div>
                  <div className="flex items-center gap-2.5 max-w-xs">
                    <div className="h-1.5 flex-1 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400" style={{ width: `${topGoal.progress || 0}%` }} />
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-rose-300">{topGoal.progress || 0}%</span>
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
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/12 transition"
          >
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
          </button>
        </div>

        <div className="px-5 sm:px-8 py-5 flex items-start justify-between gap-3 hover:bg-purple-500/[0.04] transition">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="p-2 rounded-xl bg-purple-500/12 border border-purple-400/20 flex-shrink-0">
              <History className="w-4 h-4 text-purple-400" strokeWidth={1.7} />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                {t('capsules.title')}
              </div>
              {onThisDayMemory ? (
                <>
                  <div className="text-[13px] font-medium text-white truncate">
                    {onThisDayMemory.type === 'mood' ? (
                      <span className="font-mono tabular-nums">{onThisDayMemory.score}/5 · {onThisDayMemory.date}</span>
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
            className="p-1.5 rounded-md text-slate-500 hover:text-white hover:bg-slate-800/50 transition"
          >
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </section>
    </div>
  );
}

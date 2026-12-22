import React, { useState } from 'react';
import { format } from 'date-fns';
import { 
  Smile, 
  Calendar as CalendarIcon, 
  Target, 
  BookOpen, 
  Image as ImageIcon, 
  Sparkles, 
  Sun, 
  Sunset, 
  Moon, 
  CheckCircle2, 
  Circle, 
  Plus, 
  Clock,
  Layers,
  ChevronRight
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { getDayCalendarInfo } from '../../data/calendarHolidays.js';
import { MOOD_LEVELS } from '../../data/moodConstants.js';
import { updateItem } from '../../services/storage.js';
import { expandEventsForRange } from '../../utils/recurrence.js';
import {
  capitalizeFirst,
  getPeriodLabel,
  getSectionLabel,
  isSealedCapsule,
  stripMarkdown,
  translateOrFallback
} from '../../utils/formatters.js';
import MoodCurveDiagram from '../stats/MoodCurveDiagram';
import DayDetailDrawer from '../stats/DayDetailDrawer';
import HabitsCard from '../habits/HabitsCard';
import OnThisDayCard from './OnThisDayCard';

export default function DashboardView({ 
  userData, 
  currentUser, 
  onOpenMoodCheckIn, 
  setActiveTab,
  userEmail
}) {
  const { t, lang, dateLocale } = useLanguage();
  const now = new Date();
  const todayStr = format(now, 'yyyy-MM-dd');
  const currentHour = now.getHours();
  const [inspectedDate, setInspectedDate] = useState(null);

  const events = userData?.events || [];
  const moods = userData?.moods || [];
  const goals = userData?.goals || [];
  const notes = userData?.notes || [];
  const media = userData?.media || [];
  const habits = userData?.habits || [];

  // Calendar info for today
  const todayInfo = getDayCalendarInfo(now, lang);

  // Time-based greeting
  const greeting = currentHour < 12 
    ? t('dashboard.greetingMorning')
    : currentHour < 18
    ? t('dashboard.greetingAfternoon')
    : t('dashboard.greetingEvening');

  // Today's moods by slot
  const todayMoods = moods.filter(m => m.date === todayStr);
  const morningMood = todayMoods.find(m => m.slot === 'morning');
  const afternoonMood = todayMoods.find(m => m.slot === 'afternoon');
  const eveningMood = todayMoods.find(m => m.slot === 'evening');

  const todayAvgScore = todayMoods.length > 0
    ? (todayMoods.reduce((acc, m) => acc + (m.score || 3), 0) / todayMoods.length).toFixed(1)
    : null;

  // Today's events (including recurring occurrences)
  const todayEvents = expandEventsForRange(events, todayStr, todayStr)
    .sort((a, b) => (a.startTime || '00:00').localeCompare(b.startTime || '00:00'));

  // Goals statistics
  const completedGoalsCount = goals.filter(g => g.completed).length;
  const totalGoalsCount = goals.length;
  const goalsPercent = totalGoalsCount > 0 ? Math.round((completedGoalsCount / totalGoalsCount) * 100) : 0;
  const activeGoals = goals.filter(g => !g.completed).slice(0, 4);

  // Recent Note (exclude sealed Future-Self Letters)
  const latestNote = [...notes]
    .filter((n) => !isSealedCapsule(n, todayStr))
    .sort((a, b) =>
      String(b.date || b.updatedAt || b.createdAt || '').localeCompare(
        String(a.date || a.updatedAt || a.createdAt || '')
      )
    )[0];

  // Recent Media
  const recentMedia = [...media]
    .sort((a, b) =>
      String(b.date || b.createdAt || '').localeCompare(String(a.date || a.createdAt || ''))
    )
    .slice(0, 4);

  // Life domains config
  const lifeDomains = [
    { id: 'Work', label: t('sections.work'), color: 'from-blue-600 to-indigo-600', border: 'border-blue-500/30' },
    { id: 'Health', label: t('sections.health'), color: 'from-emerald-600 to-teal-600', border: 'border-emerald-500/30' },
    { id: 'Activities', label: t('sections.activities'), color: 'from-amber-600 to-orange-600', border: 'border-amber-500/30' },
    { id: 'Hobbies', label: t('sections.hobbies'), color: 'from-purple-600 to-violet-600', border: 'border-purple-500/30' },
    { id: 'Production', label: t('sections.production'), color: 'from-pink-600 to-rose-600', border: 'border-pink-500/30' },
  ];

  const handleToggleGoal = (goal, e) => {
    e.stopPropagation();
    try {
      const nextCompleted = !goal.completed;
      updateItem(userEmail, 'goals', goal.id, {
        completed: nextCompleted,
        progress: nextCompleted ? 100 : goal.progress === 100 ? 50 : goal.progress
      });
    } catch (err) {
      console.error('Failed to toggle goal:', err);
    }
  };

  const handleCardKeyDown = (action) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      action();
    }
  };

  const getMoodEmoji = (score) => {
    return (MOOD_LEVELS.find(m => m.score === score) || MOOD_LEVELS[2]).emoji;
  };

  const getMoodScoreLabel = (score) => {
    const fallback = (MOOD_LEVELS.find(m => m.score === score) || MOOD_LEVELS[2]).label;
    return translateOrFallback(t, `mood.scoreLevels.${score}.label`, fallback);
  };

  const formatMoodActivities = (activities) => {
    if (!activities || activities.length === 0) return t('dashboard.moodLogged');
    return activities
      .map((actId) => {
        const key = `mood.activities.${actId}`;
        const label = t(key);
        return label !== key ? label : actId;
      })
      .join(', ');
  };

  const slotConfigs = [
    {
      slot: 'morning',
      mood: morningMood,
      label: t('mood.morning'),
      timeRange: '06:00 - 12:00',
      icon: Sun,
      iconColor: 'text-amber-400',
      btnClass: 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border-amber-500/30'
    },
    {
      slot: 'afternoon',
      mood: afternoonMood,
      label: t('mood.afternoon'),
      timeRange: '12:00 - 18:00',
      icon: Sunset,
      iconColor: 'text-orange-400',
      btnClass: 'bg-orange-500/10 hover:bg-orange-500/20 text-orange-300 border-orange-500/30'
    },
    {
      slot: 'evening',
      mood: eveningMood,
      label: t('mood.evening'),
      timeRange: '18:00 - 24:00',
      icon: Moon,
      iconColor: 'text-indigo-400',
      btnClass: 'bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
    }
  ];

  return (
    <>
      <div className="space-y-6">
        {/* 1. Hero Welcome & Today Header */}
        <div className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-slate-900/90 to-cyan-950/40 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-cyan-950/80 border border-cyan-500/30 text-cyan-400 text-xs font-semibold mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('app.tagline')}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {greeting}, <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">{currentUser?.name || t('app.user')}</span>!
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                {t('dashboard.welcomeSubtitle')}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-3 text-xs text-slate-300">
                <span className="font-semibold text-white bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700/60">
                  {capitalizeFirst(format(now, 'EEEE d MMMM yyyy', { locale: dateLocale }))}
                </span>

                {todayInfo.nameDay && (
                  <span className="bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700/60 text-slate-400">
                    {t('app.namedayLabel')} <strong className="text-cyan-400 font-medium">{todayInfo.nameDay}</strong>
                  </span>
                )}

                {todayInfo.holiday && (
                  <span className="bg-red-950/80 text-red-300 px-2.5 py-1 rounded-lg border border-red-800/60 font-semibold flex items-center space-x-1">
                    <span>{todayInfo.flag}</span>
                    <span>{todayInfo.holiday}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex flex-wrap md:flex-col lg:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => onOpenMoodCheckIn(todayStr)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition flex items-center space-x-1.5 shadow-sm"
              >
                <Smile className="w-3.5 h-3.5" />
                <span>{t('nav.mood')}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('calendar')}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 transition flex items-center space-x-1.5 shadow-sm"
              >
                <CalendarIcon className="w-3.5 h-3.5" />
                <span>{t('dashboard.openCalendar')}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('goals')}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 transition flex items-center space-x-1.5 shadow-sm"
              >
                <Target className="w-3.5 h-3.5" />
                <span>{t('nav.goals')}</span>
              </button>
            </div>
          </div>

          {/* Ambient background glow */}
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        </div>

        {/* 2. Key Metrics Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center space-x-3.5 shadow-lg">
            <div className="w-11 h-11 rounded-xl bg-amber-950/60 border border-amber-500/30 flex items-center justify-center text-amber-400 flex-shrink-0">
              <Smile className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-400 truncate">{t('dashboard.statMoodAvg')}</div>
              <div className="text-xl font-bold text-white">
                {todayAvgScore ? `${todayAvgScore} / 5` : '—'}
              </div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center space-x-3.5 shadow-lg">
            <div className="w-11 h-11 rounded-xl bg-emerald-950/60 border border-emerald-500/30 flex items-center justify-center text-emerald-400 flex-shrink-0">
              <Target className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-400 truncate">{t('dashboard.statCompletedGoals')}</div>
              <div className="text-xl font-bold text-white">
                {completedGoalsCount} <span className="text-xs text-slate-500 font-normal">/ {totalGoalsCount} ({goalsPercent}%)</span>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center space-x-3.5 shadow-lg">
            <div className="w-11 h-11 rounded-xl bg-cyan-950/60 border border-cyan-500/30 flex items-center justify-center text-cyan-400 flex-shrink-0">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-400 truncate">{t('dashboard.statTodayEvents')}</div>
              <div className="text-xl font-bold text-white">
                {todayEvents.length}
              </div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center space-x-3.5 shadow-lg">
            <div className="w-11 h-11 rounded-xl bg-purple-950/60 border border-purple-500/30 flex items-center justify-center text-purple-400 flex-shrink-0">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-400 truncate">{t('dashboard.statTotalMemories')}</div>
              <div className="text-xl font-bold text-white">
                {notes.length + media.length}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Main Split: Daily Mood 3x & Today's Schedule */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column (2 Cols): Mood 3x Check-ins */}
          <div className="lg:col-span-2 space-y-6">
            {/* Mood 3x Widget */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center space-x-2">
                    <Smile className="w-4 h-4 text-amber-400 flex-shrink-0" />
                    <span>{t('dashboard.todayMoodTitle')}</span>
                  </h2>
                  <p className="text-xs text-slate-400">{t('dashboard.todayMoodSubtitle')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('mood')}
                  className="text-xs text-cyan-400 hover:text-cyan-300 font-medium flex items-center space-x-1 whitespace-nowrap"
                >
                  <span>{t('nav.mood')}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {slotConfigs.map(({ slot, mood, label, timeRange, icon: SlotIcon, iconColor, btnClass }) => (
                  <div
                    key={slot}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenMoodCheckIn(todayStr, slot)}
                    onKeyDown={handleCardKeyDown(() => onOpenMoodCheckIn(todayStr, slot))}
                    className={`p-4 rounded-xl border transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500/60 ${
                      mood
                        ? 'bg-slate-950/80 border-cyan-500/30 hover:border-cyan-400/60'
                        : 'bg-slate-950/40 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-slate-300 flex items-center space-x-1.5">
                        <SlotIcon className={`w-4 h-4 ${iconColor}`} />
                        <span>{label}</span>
                      </span>
                      <span className="text-[10px] text-slate-500">{timeRange}</span>
                    </div>

                    {mood ? (
                      <div className="flex items-center space-x-2.5 mt-2">
                        <span className="text-2xl">{getMoodEmoji(mood.score)}</span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white">
                            {getMoodScoreLabel(mood.score)} <span className="text-slate-500 font-normal">({mood.score}/5)</span>
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {formatMoodActivities(mood.activities)}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenMoodCheckIn(todayStr, slot);
                        }}
                        className={`w-full mt-2 py-1.5 px-3 rounded-lg text-xs font-semibold border transition flex items-center justify-center space-x-1 ${btnClass}`}
                      >
                        <Plus className="w-3 h-3" />
                        <span>{t('dashboard.logMoodBtn')}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Active Goals Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center space-x-2">
                    <Target className="w-4 h-4 text-emerald-400" />
                    <span>{t('dashboard.activeGoalsTitle')}</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    {completedGoalsCount} / {totalGoalsCount} {t('goals.completedBadge')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('goals')}
                  className="text-xs text-cyan-400 hover:text-cyan-300 font-medium flex items-center space-x-1"
                >
                  <span>{t('dashboard.viewAllGoals')}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {activeGoals.length === 0 ? (
                <div className="p-6 text-center text-slate-500 text-xs bg-slate-950/40 rounded-xl border border-slate-800/60">
                  {t('dashboard.noActiveGoals')}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeGoals.map(goal => (
                    <div
                      key={goal.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveTab('goals')}
                      onKeyDown={handleCardKeyDown(() => setActiveTab('goals'))}
                      className="group p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 transition flex items-center justify-between gap-3 cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500/60"
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        <button
                          type="button"
                          onClick={(e) => handleToggleGoal(goal, e)}
                          className="text-slate-500 hover:text-emerald-400 transition flex-shrink-0"
                        >
                          {goal.completed ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                          ) : (
                            <Circle className="w-5 h-5" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate group-hover:text-cyan-300 transition">
                            {goal.title}
                          </div>
                          <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-0.5">
                            <span>{getPeriodLabel(goal.period, t)}</span>
                            {goal.targetDate && (
                              <>
                                <span>•</span>
                                <span>{goal.targetDate}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 flex-shrink-0">
                        <div className="w-20 bg-slate-800 rounded-full h-1.5 overflow-hidden hidden sm:block">
                          <div 
                            className="bg-gradient-to-r from-cyan-500 to-emerald-500 h-full rounded-full"
                            style={{ width: `${goal.progress || 0}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-semibold text-slate-400 w-7 text-right">
                          {goal.progress || 0}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column (1 Col): Today's Schedule & Life Domains */}
          <div className="space-y-6">
            {/* Today's Schedule Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white flex items-center space-x-2">
                  <CalendarIcon className="w-4 h-4 text-cyan-400" />
                  <span>{t('dashboard.todaySchedule')}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('calendar')}
                  className="text-xs text-cyan-400 hover:text-cyan-300 font-medium"
                >
                  {t('dashboard.openCalendar')}
                </button>
              </div>

              {todayEvents.length === 0 ? (
                <div className="p-6 text-center space-y-2 bg-slate-950/40 rounded-xl border border-slate-800/60">
                  <p className="text-xs text-slate-400">{t('dashboard.noEventsToday')}</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('calendar')}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-semibold transition"
                  >
                    {t('dashboard.addEventQuick')}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {todayEvents.map(event => (
                    <div
                      key={event.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveTab('calendar')}
                      onKeyDown={handleCardKeyDown(() => setActiveTab('calendar'))}
                      className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 hover:border-cyan-500/40 transition flex items-center justify-between gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500/60"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{event.title}</div>
                        <div className="text-[10px] text-slate-400 flex items-center space-x-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          <span>{event.startTime || '—'} - {event.endTime || '—'}</span>
                        </div>
                      </div>
                      {event.section && (
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700 whitespace-nowrap flex-shrink-0">
                          {getSectionLabel(event.section, t)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 5 Life Domains Shortcut */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white flex items-center space-x-2">
                  <Layers className="w-4 h-4 text-purple-400" />
                  <span>{t('dashboard.domainsTitle')}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('sections')}
                  className="text-xs text-cyan-400 hover:text-cyan-300 font-medium"
                >
                  {t('dashboard.viewAllSections')}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {lifeDomains.map(domain => {
                  const domainGoals = goals.filter(g => g.section === domain.id);
                  const domainEvents = events.filter(e => e.section === domain.id);
                  return (
                    <div
                      key={domain.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveTab('sections')}
                      onKeyDown={handleCardKeyDown(() => setActiveTab('sections'))}
                      className="p-2.5 rounded-xl bg-slate-950/50 border border-slate-800 hover:border-slate-700 transition flex items-center justify-between gap-2 cursor-pointer group focus:outline-none focus:ring-2 focus:ring-cyan-500/60"
                    >
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <div className={`w-2 h-2 rounded-full flex-shrink-0 bg-gradient-to-r ${domain.color}`} />
                        <span className="text-xs font-medium text-slate-200 group-hover:text-white truncate">
                          {domain.label}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 whitespace-nowrap flex-shrink-0">
                        {domainGoals.length} {t('backup.goals').toLowerCase()} • {domainEvents.length} {t('backup.events').toLowerCase()}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* 4. Interactive Mood Curve Diagram */}
        <HabitsCard habits={habits} userEmail={userEmail} />

        <OnThisDayCard
          moods={moods}
          notes={notes}
          media={media}
          userEmail={userEmail}
        />

        <MoodCurveDiagram
          moods={moods}
          onSelectDay={(dateStr) => setInspectedDate(dateStr)}
        />

        {/* 5. Bottom Row: Recent Journal Note & Photo Memories */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Recent Note Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white flex items-center space-x-2">
                <BookOpen className="w-4 h-4 text-blue-400" />
                <span>{t('dashboard.recentNotesTitle')}</span>
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('notes')}
                className="text-xs text-cyan-400 hover:text-cyan-300 font-medium"
              >
                {t('dashboard.viewAllNotes')}
              </button>
            </div>

            {latestNote ? (
              <div 
                role="button"
                tabIndex={0}
                onClick={() => setActiveTab('notes')}
                onKeyDown={handleCardKeyDown(() => setActiveTab('notes'))}
                className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-slate-700 transition cursor-pointer space-y-2 focus:outline-none focus:ring-2 focus:ring-cyan-500/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-white truncate">{latestNote.title}</h4>
                  <span className="text-[10px] text-slate-500 flex-shrink-0">
                    {latestNote.date || (latestNote.updatedAt ? String(latestNote.updatedAt).slice(0, 10) : '')}
                  </span>
                </div>
                <p className="text-xs text-slate-400 line-clamp-2">
                  {stripMarkdown(latestNote.content)}
                </p>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500 bg-slate-950/40 rounded-xl border border-slate-800/60">
                {t('dashboard.noNotesYet')}
              </div>
            )}
          </div>

          {/* Photo Memories Gallery */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white flex items-center space-x-2">
                <ImageIcon className="w-4 h-4 text-pink-400" />
                <span>{t('dashboard.recentMemoriesTitle')}</span>
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('media')}
                className="text-xs text-cyan-400 hover:text-cyan-300 font-medium"
              >
                {t('dashboard.viewGallery')}
              </button>
            </div>

            {recentMedia.length > 0 ? (
              <div className="grid grid-cols-4 gap-2.5">
                {recentMedia.map(item => (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setActiveTab('media')}
                    onKeyDown={handleCardKeyDown(() => setActiveTab('media'))}
                    className="aspect-square rounded-xl overflow-hidden bg-slate-950 border border-slate-800 hover:border-cyan-500/40 transition cursor-pointer relative group focus:outline-none focus:ring-2 focus:ring-cyan-500/60"
                  >
                    <img
                      src={item.thumbnailUrl || item.dataUrl}
                      alt={item.title || 'Memory'}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500 bg-slate-950/40 rounded-xl border border-slate-800/60">
                {t('dashboard.noMediaYet')}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Side Drawer for Inspected Day from Diagram */}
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

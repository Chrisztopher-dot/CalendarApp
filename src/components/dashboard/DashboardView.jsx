import React, { useState } from 'react';
import { format } from 'date-fns';
import { 
  Smile, 
  Calendar as CalendarIcon, 
  Target, 
  BookOpen, 
  Image as ImageIcon, 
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
import { calculateDailyEnergyBudget, resolveEnergyCapacity } from '../../services/energyBudget.js';
import {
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
import DashboardHero from './DashboardHero';
import DashboardMetricTiles from './DashboardMetricTiles';
import EnergyBudgetBar from './EnergyBudgetBar';
import { runWithViewTransition } from '../common/ViewTransition.js';

export default function DashboardView({ 
  userData, 
  currentUser, 
  onOpenMoodCheckIn, 
  onOpenRitual,
  onOpenWeeklyReview,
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

  // Today's events (including recurring occurrences) & daily Energy Budget
  const todayEvents = expandEventsForRange(events, todayStr, todayStr)
    .sort((a, b) => (a.startTime || '00:00').localeCompare(b.startTime || '00:00'));
  const energyCapacity = resolveEnergyCapacity(userData?.settings);
  const todayEnergyBudget = calculateDailyEnergyBudget(todayEvents, energyCapacity, todayStr);
  const dailyFocus = userData?.settings?.dailyFocus?.[todayStr] || '';

  // Goals statistics
  const completedGoalsCount = goals.filter(g => g.completed).length;
  const totalGoalsCount = goals.length;
  const goalsPercent = totalGoalsCount > 0 ? Math.round((completedGoalsCount / totalGoalsCount) * 100) : 0;
  const activeGoals = goals.filter(g => !g.completed).slice(0, 4);

  // Recent Note (exclude sealed Future-Self Letters)
  const visibleNotes = notes.filter((n) => !isSealedCapsule(n, todayStr));
  const latestNote = [...visibleNotes]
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
        {/* 1. Hero Welcome, Solar Times & Ritual Actions */}
        <DashboardHero
          now={now}
          todayInfo={todayInfo}
          greeting={greeting}
          currentUser={currentUser}
          dateLocale={dateLocale}
          t={t}
          dailyFocus={dailyFocus}
          onOpenRitual={onOpenRitual}
          onOpenWeeklyReview={onOpenWeeklyReview}
          setActiveTab={setActiveTab}
        />

        {/* 2. Key Metrics Tiles */}
        <DashboardMetricTiles
          todayAvgScore={todayAvgScore}
          completedGoalsCount={completedGoalsCount}
          totalGoalsCount={totalGoalsCount}
          goalsPercent={goalsPercent}
          todayEventsCount={todayEvents.length}
          memoriesCount={visibleNotes.length + media.length}
          t={t}
        />

        {/* 3. Asymmetric Bento Grid: Primary Flow (7 cols) & Rhythm Rail (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column (7 Cols): Mood 3x Check-ins + Energy Budget + Active Goals */}
          <div className="lg:col-span-7 space-y-5">
            {/* Mood 3x Widget */}
            <div className="bento-tile bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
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

            {/* Energy Budget Bento Tile */}
            <div className="bento-tile bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <EnergyBudgetBar budget={todayEnergyBudget} title={t('energy.title')} />
            </div>

            {/* Active Goals Card */}
            <div className="bento-tile bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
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

          {/* Right Column (5 Cols): Today's Schedule, Habits & Life Domains */}
          <div className="lg:col-span-5 space-y-5">
            {/* Today's Schedule Card */}
            <div className="bento-tile bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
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

            {/* Habits & Streaks Bento Tile */}
            <HabitsCard habits={habits} userEmail={userEmail} />

            {/* 5 Life Domains Shortcut */}
            <div className="bento-tile bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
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
                        {domainGoals.length}{' '}
                        {lang === 'sv'
                          ? t('backup.goals').toLowerCase()
                          : domainGoals.length === 1 ? 'goal' : 'goals'}{' '}
                        • {domainEvents.length}{' '}
                        {lang === 'sv'
                          ? (domainEvents.length === 1 ? 'händelse' : 'händelser')
                          : domainEvents.length === 1 ? 'event' : 'events'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* 4. Asymmetric Bento Row: Interactive Mood Curve (8 cols) & On This Day / Time Capsules (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8">
            <MoodCurveDiagram
              moods={moods}
              events={events}
              habits={habits}
              onSelectDay={(dateStr) => runWithViewTransition(() => setInspectedDate(dateStr))}
            />
          </div>
          <div className="lg:col-span-4">
            <OnThisDayCard
              moods={moods}
              notes={notes}
              media={media}
              userEmail={userEmail}
            />
          </div>
        </div>

        {/* 5. Bottom Row: Recent Journal Note & Photo Memories */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Recent Note Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-white flex items-center space-x-2 min-w-0">
                <BookOpen className="w-4 h-4 text-blue-400 flex-shrink-0" />
                <span className="truncate">{t('dashboard.recentNotesTitle')}</span>
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('notes')}
                className="text-xs text-cyan-400 hover:text-cyan-300 font-medium whitespace-nowrap flex-shrink-0"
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
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-white flex items-center space-x-2 min-w-0">
                <ImageIcon className="w-4 h-4 text-pink-400 flex-shrink-0" />
                <span className="truncate">{t('dashboard.recentMemoriesTitle')}</span>
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('media')}
                className="text-xs text-cyan-400 hover:text-cyan-300 font-medium whitespace-nowrap flex-shrink-0"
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

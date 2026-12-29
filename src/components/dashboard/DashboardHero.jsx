import React from 'react';
import { format } from 'date-fns';
import { Sun, Moon, Sparkles, Calendar as CalendarIcon, Target } from 'lucide-react';
import { capitalizeFirst } from '../../utils/formatters.js';
import { useTheme } from '../../theme/ThemeContext.jsx';

export default function DashboardHero({
  now,
  todayInfo,
  greeting,
  currentUser,
  dateLocale,
  t,
  dailyFocus = '',
  onOpenRitual,
  onOpenWeeklyReview,
  setActiveTab,
}) {
  const { daylight, solarPhase } = useTheme();
  const phaseLabel = t(`solar.${solarPhase}`);

  return (
    <div className="dashboard-hero bento-tile relative overflow-hidden bg-gradient-to-r from-slate-900 via-slate-900/90 to-cyan-950/40 border border-slate-800 rounded-3xl p-6 sm:p-7">
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-cyan-950/80 border border-cyan-500/30 text-cyan-400 text-[11px] font-semibold">
              <Sparkles className="w-3 h-3" />
              <span>{t('app.tagline')}</span>
            </span>

            {daylight && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-950/40 border border-amber-500/30 text-amber-300 text-[11px] font-medium">
                <Sun className="w-3 h-3" />
                <span>
                  {daylight.city} · {daylight.sunrise}–{daylight.sunset} ({phaseLabel})
                </span>
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {greeting},{' '}
            <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
              {currentUser?.name || t('app.user')}
            </span>
          </h1>

          {dailyFocus ? (
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              <span className="text-slate-500 font-medium">{t('ritual.focusLabel')}:</span>{' '}
              <span className="font-medium text-white">{dailyFocus}</span>
            </p>
          ) : (
            <p className="text-sm text-slate-400">{t('dashboard.welcomeSubtitle')}</p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-300">
            <span className="font-semibold text-white bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700/60">
              {capitalizeFirst(format(now, 'EEEE d MMMM yyyy', { locale: dateLocale }))}
            </span>

            {todayInfo.nameDay && (
              <span className="bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700/60 text-slate-400">
                {t('app.namedayLabel')}{' '}
                <strong className="text-cyan-400 font-medium">{todayInfo.nameDay}</strong>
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

        {/* Quiet Luxury Ritual & Navigation Actions */}
        <div className="flex flex-wrap gap-2 lg:max-w-sm lg:justify-end">
          <button
            type="button"
            onClick={() => onOpenRitual?.('morning')}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition flex items-center gap-1.5"
          >
            <Sun className="w-3.5 h-3.5" />
            <span>{t('ritual.morningBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenRitual?.('evening')}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 transition flex items-center gap-1.5"
          >
            <Moon className="w-3.5 h-3.5" />
            <span>{t('ritual.eveningBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenWeeklyReview?.()}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 transition flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('weeklyReview.openBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 transition flex items-center gap-1.5"
          >
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>{t('dashboard.openCalendar')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('goals')}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 transition flex items-center gap-1.5"
          >
            <Target className="w-3.5 h-3.5" />
            <span>{t('nav.goals')}</span>
          </button>
        </div>
      </div>

      {/* Subtle ambient accent */}
      <div className="absolute top-0 right-0 -mt-12 -mr-12 w-64 h-64 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
    </div>
  );
}

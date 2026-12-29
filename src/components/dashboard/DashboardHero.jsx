import React from 'react';
import { format } from 'date-fns';
import { Smile, Calendar as CalendarIcon, Target, Sparkles } from 'lucide-react';
import { capitalizeFirst } from '../../utils/formatters.js';

export default function DashboardHero({
  now,
  todayStr,
  todayInfo,
  greeting,
  currentUser,
  dateLocale,
  t,
  onOpenMoodCheckIn,
  setActiveTab,
}) {
  return (
    <div className="dashboard-hero relative overflow-hidden bg-gradient-to-r from-slate-900 via-slate-900/90 to-cyan-950/40 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-cyan-950/80 border border-cyan-500/30 text-cyan-400 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('app.tagline')}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {greeting},{' '}
            <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
              {currentUser?.name || t('app.user')}
            </span>
            !
          </h1>
          <p className="text-sm text-slate-400 mt-1">{t('dashboard.welcomeSubtitle')}</p>

          <div className="flex flex-wrap items-center gap-2 pt-3 text-xs text-slate-300">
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
  );
}

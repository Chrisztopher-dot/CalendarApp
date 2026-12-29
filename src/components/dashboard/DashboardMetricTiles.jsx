import React from 'react';
import { Smile, Target, Calendar as CalendarIcon, Image as ImageIcon } from 'lucide-react';

export default function DashboardMetricTiles({
  todayAvgScore,
  completedGoalsCount,
  totalGoalsCount,
  goalsPercent,
  todayEventsCount,
  memoriesCount,
  t,
}) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 sm:p-4 flex items-center space-x-3 shadow-lg">
        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-amber-950/60 border border-amber-500/30 flex items-center justify-center text-amber-400 flex-shrink-0">
          <Smile className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-slate-400 leading-tight line-clamp-2">
            {t('dashboard.statMoodAvg')}
          </div>
          <div className="text-lg sm:text-xl font-bold text-white mt-0.5">
            {todayAvgScore ? `${todayAvgScore} / 5` : '—'}
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 sm:p-4 flex items-center space-x-3 shadow-lg">
        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-emerald-950/60 border border-emerald-500/30 flex items-center justify-center text-emerald-400 flex-shrink-0">
          <Target className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-slate-400 leading-tight line-clamp-2">
            {t('dashboard.statCompletedGoals')}
          </div>
          <div className="text-lg sm:text-xl font-bold text-white mt-0.5">
            {completedGoalsCount}{' '}
            <span className="text-xs text-slate-500 font-normal">
              / {totalGoalsCount} ({goalsPercent}%)
            </span>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 sm:p-4 flex items-center space-x-3 shadow-lg">
        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-cyan-950/60 border border-cyan-500/30 flex items-center justify-center text-cyan-400 flex-shrink-0">
          <CalendarIcon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-slate-400 leading-tight line-clamp-2">
            {t('dashboard.statTodayEvents')}
          </div>
          <div className="text-lg sm:text-xl font-bold text-white mt-0.5">{todayEventsCount}</div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 sm:p-4 flex items-center space-x-3 shadow-lg">
        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-purple-950/60 border border-purple-500/30 flex items-center justify-center text-purple-400 flex-shrink-0">
          <ImageIcon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-slate-400 leading-tight line-clamp-2">
            {t('dashboard.statTotalMemories')}
          </div>
          <div className="text-lg sm:text-xl font-bold text-white mt-0.5">{memoriesCount}</div>
        </div>
      </div>
    </div>
  );
}

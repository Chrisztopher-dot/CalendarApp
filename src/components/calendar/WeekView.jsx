import React from 'react';
import { startOfWeek, endOfWeek, eachDayOfInterval, format, isToday, getISOWeek } from 'date-fns';
import { getDayCalendarInfo } from '../../data/calendarHolidays.js';
import { Plus, Clock, Repeat, Zap, BatteryLow, Flag } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';

const SECTION_STYLES = {
  Work: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  Health: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  Activities: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  Hobbies: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  Production: 'bg-pink-500/20 text-pink-300 border-pink-500/30',
};

export default function WeekView({ 
  currentDate, 
  events = [], 
  moods = [], 
  onSelectDay, 
  onSelectEvent, 
  onAddEvent,
  onMoveEvent
}) {
  const { t, lang, dateLocale, languageInfo } = useLanguage();

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: weekStart, end: weekEnd });
  const isoWeek = getISOWeek(weekStart);
  const weekDateSet = new Set(days.map((d) => format(d, 'yyyy-MM-dd')));
  const weekEvents = events.filter((e) => weekDateSet.has(e.date));
  const energizingCount = weekEvents.filter((e) => e.energy === 'energizing').length;
  const drainingCount = weekEvents.filter((e) => e.energy === 'draining').length;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      <div className="px-4 py-2 border-b border-slate-800 bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex items-center gap-3">
          <span className="font-mono tabular-nums font-medium text-sky-400">
            {`${languageInfo.weekWord} ${isoWeek}`}
          </span>
          {(energizingCount > 0 || drainingCount > 0) && (
            <span className="text-[11px] font-mono tabular-nums flex items-center gap-2.5">
              {energizingCount > 0 && (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <Zap className="w-3 h-3" strokeWidth={1.6} />
                  {energizingCount}
                </span>
              )}
              {drainingCount > 0 && (
                <span className="inline-flex items-center gap-1 text-rose-400">
                  <BatteryLow className="w-3 h-3" strokeWidth={1.6} />
                  {drainingCount}
                </span>
              )}
            </span>
          )}
        </div>
        <span className="font-mono tabular-nums text-[11px]">
          {format(weekStart, 'd MMM', { locale: dateLocale })} – {format(weekEnd, 'd MMM yyyy', { locale: dateLocale })}
        </span>
      </div>
      {/* 7 Columns for the week */}
      <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-slate-800">
        {days.map((day) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const dayInfo = getDayCalendarInfo(day, lang);
          const isCurrentDay = isToday(day);
          const dayEvents = events
            .filter(e => e.date === dateStr)
            .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
          const dayMoods = moods.filter(m => m.date === dateStr);

          return (
            <div
              key={dateStr}
              onDragOver={(e) => {
                if (onMoveEvent) e.preventDefault();
              }}
              onDrop={(e) => {
                if (!onMoveEvent) return;
                e.preventDefault();
                const eventId = e.dataTransfer.getData('text/plain');
                if (eventId) onMoveEvent(eventId, dateStr);
              }}
              className="flex flex-col min-h-[420px] bg-slate-950/30"
            >
              {/* Day Header */}
              <div 
                onClick={() => onSelectDay(dateStr)}
                className={`p-3 border-b border-slate-800 cursor-pointer transition ${
                  isCurrentDay ? 'bg-cyan-950/30' : 'hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-1 min-w-0">
                  <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider truncate">
                    {format(day, 'EEE', { locale: dateLocale })}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddEvent(dateStr);
                    }}
                    title={t('calendar.addEvent')}
                    aria-label={t('calendar.addEvent')}
                    className="p-1 text-slate-500 hover:text-white rounded hover:bg-slate-800 flex-shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-baseline space-x-2 mt-1">
                  <span className={`text-lg font-mono tabular-nums font-medium ${
                    isCurrentDay ? 'text-sky-400' : dayInfo.isRedDay ? 'text-red-400' : 'text-slate-200'
                  }`}>
                    {format(day, 'd MMM', { locale: dateLocale })}
                  </span>
                </div>

                {/* Holiday Badge */}
                {dayInfo.holiday && (
                  <div
                    title={dayInfo.holiday}
                    className={`mt-1 flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-md border min-w-0 ${
                      dayInfo.isRedDay
                        ? 'text-red-300 bg-red-950/50 border-red-900/50'
                        : 'text-amber-300 bg-amber-950/40 border-amber-900/40'
                    }`}
                  >
                    <Flag className="w-2.5 h-2.5 flex-shrink-0" strokeWidth={1.6} />
                    <span className="truncate">{dayInfo.holiday}</span>
                  </div>
                )}

                {/* Name Day (if any) */}
                {dayInfo.nameDay && (
                  <div className="text-[10px] text-slate-500 italic mt-0.5 truncate">
                    {dayInfo.nameDay}
                  </div>
                )}

                {/* Mood Snapshot */}
                {dayMoods.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-800/60 flex flex-wrap items-center gap-1">
                    {dayMoods.map((m) => (
                      <span
                        key={m.id}
                        title={`${m.slot}: ${m.score}/5`}
                        className="inline-flex items-center gap-1 font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300"
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${m.score >= 4 ? 'bg-emerald-400' : m.score >= 3 ? 'bg-amber-400' : 'bg-rose-400'}`} />
                        {m.score}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Event Cards */}
              <div className="p-2 flex-1 space-y-2 overflow-y-auto max-h-[500px]">
                {dayEvents.length === 0 ? (
                  <div className="text-[11px] text-slate-600 text-center py-6">
                    {t('calendar.noEvents')}
                  </div>
                ) : (
                  dayEvents.map((event) => {
                    const style = SECTION_STYLES[event.section] || 'bg-slate-800 text-slate-300 border-slate-700';
                    const isRecurring = Boolean(event.isRecurringInstance || (event.recurrence && event.recurrence !== 'none'));
                    const isDraggable = Boolean(onMoveEvent) && !isRecurring;
                    return (
                      <div
                        key={event.id}
                        draggable={isDraggable}
                        onDragStart={(e) => {
                          if (!isDraggable) return;
                          e.stopPropagation();
                          e.dataTransfer.setData('text/plain', event.originalEvent?.id || event.id);
                        }}
                        onClick={() => onSelectEvent(event)}
                        className={`p-2.5 rounded-xl border text-xs hover:shadow-lg transition ${
                          isDraggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                        } ${style}`}
                      >
                        <div className="flex items-center justify-between text-[10px] opacity-80 mb-1">
                          <span className="flex items-center space-x-1">
                            <Clock className="w-3 h-3" />
                            <span>{event.startTime} - {event.endTime}</span>
                          </span>
                          {event.recurrence && event.recurrence !== 'none' && (
                            <span title={t('calendar.recurringBadge')} className="inline-flex flex-shrink-0">
                              <Repeat className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <div className="font-semibold">{event.title}</div>
                        {event.description && (
                          <div className="text-[10px] opacity-75 line-clamp-2 mt-1">
                            {event.description}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

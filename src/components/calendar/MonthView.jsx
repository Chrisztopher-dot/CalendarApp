import React from 'react';
import { 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  format, 
  isSameMonth, 
  isToday 
} from 'date-fns';
import { getDayCalendarInfo } from '../../data/calendarHolidays.js';
import { getSwedishExtraMarkers } from '../../data/swedishCalendarExtras.js';
import { Plus, Repeat, Flag } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';

const SECTION_STYLES = {
  Work: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  Health: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  Activities: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  Hobbies: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  Production: 'bg-pink-500/20 text-pink-300 border-pink-500/30',
  Socialize: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
};

export default function MonthView({ 
  currentDate, 
  events = [], 
  moods = [], 
  onSelectDay, 
  onSelectEvent, 
  onAddEvent,
  onMoveEvent
}) {
  const { t, lang, dateLocale, languageInfo } = useLanguage();

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  // Weeks start on Monday (weekStartsOn: 1)
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  const weekDays = t('calendar.weekDays');

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      {/* Weekday Header */}
      <div className="grid grid-cols-7 border-b border-slate-800 bg-slate-950/60 text-center py-2">
        {weekDays.map((dayName, idx) => (
          <div 
            key={dayName} 
            className={`text-[11px] font-medium tracking-wider uppercase ${
              idx === 5 || idx === 6 ? 'text-red-400/90' : 'text-slate-500'
            }`}
          >
            {dayName}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-800/80 bg-slate-950/40">
        {days.map((day, idx) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const dayInfo = getDayCalendarInfo(day, lang);
          const extras = lang === 'sv' ? getSwedishExtraMarkers(day) : { isoWeek: getSwedishExtraMarkers(day).isoWeek };
          const isMonday = idx % 7 === 0;
          const isCurrentMonth = isSameMonth(day, currentDate);
          const isCurrentDay = isToday(day);
          
          // Events for this day
          const dayEvents = events
            .filter(e => e.date === dateStr)
            .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
          // Moods for this day
          const dayMoods = moods.filter(m => m.date === dateStr);
          const avgScore = dayMoods.length > 0 
            ? (dayMoods.reduce((acc, m) => acc + m.score, 0) / dayMoods.length).toFixed(1)
            : null;

          return (
            <div
              key={dateStr}
              data-date={dateStr}
              onClick={() => onSelectDay(dateStr)}
              onDragOver={(e) => {
                if (onMoveEvent) e.preventDefault();
              }}
              onDrop={(e) => {
                if (!onMoveEvent) return;
                e.preventDefault();
                const eventId = e.dataTransfer.getData('text/plain');
                if (eventId) onMoveEvent(eventId, dateStr);
              }}
              className={`min-h-[110px] sm:min-h-[125px] p-1.5 sm:p-2 flex flex-col justify-between transition-colors group cursor-pointer ${
                isCurrentMonth ? 'bg-slate-900/40 hover:bg-slate-800/40' : 'bg-slate-950/70 text-slate-600'
              } ${isCurrentDay ? 'ring-1 ring-inset ring-cyan-500/50 bg-cyan-950/10' : ''}`}
            >
              {/* Day Cell Header */}
              <div className="min-w-0">
                <div className="flex items-start justify-between gap-0.5">
                  <div className="flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center gap-0.5 sm:gap-1.5 min-w-0">
                    <span
                      className={`text-xs sm:text-[13px] font-mono tabular-nums font-medium inline-flex items-center justify-center w-6 h-6 rounded-full ${
                        isCurrentDay
                          ? 'bg-sky-600 text-white font-semibold'
                          : dayInfo.isRedDay
                          ? 'text-red-400 font-semibold'
                          : isCurrentMonth
                          ? 'text-slate-200'
                          : 'text-slate-600'
                      }`}
                    >
                      {format(day, 'd', { locale: dateLocale })}
                    </span>
                    {isMonday && (
                      <span className="font-mono tabular-nums text-[9px] font-medium text-slate-500 bg-slate-800/60 px-1 rounded whitespace-nowrap">
                        {`${languageInfo.weekPrefix}${extras.isoWeek}`}
                      </span>
                    )}

                    {/* Mood indicator (numeric tabular score + dot) */}
                    {avgScore && (
                      <span 
                        title={`${t('calendar.daysMoodAvg')} ${avgScore}/5`}
                        className={`inline-flex items-center gap-1 font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded-md font-medium ${
                          avgScore >= 4 ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/50' :
                          avgScore >= 2.5 ? 'bg-amber-950 text-amber-300 border border-amber-800/50' :
                          'bg-rose-950 text-rose-300 border border-rose-800/50'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${avgScore >= 4 ? 'bg-emerald-400' : avgScore >= 2.5 ? 'bg-amber-400' : 'bg-rose-400'}`} />
                        {avgScore}
                      </span>
                    )}
                  </div>

                  {/* Add event on hover button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddEvent(dateStr);
                    }}
                    title={t('calendar.addEvent')}
                    aria-label={t('calendar.addEvent')}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Holiday or Eve Label */}
                {dayInfo.holiday && (
                  <div 
                    title={dayInfo.holiday} 
                    className={`mt-1 text-[10px] font-medium leading-tight truncate px-1 rounded ${
                      dayInfo.isRedDay 
                        ? 'text-red-300 bg-red-950/50 border border-red-900/40' 
                        : 'text-amber-300 bg-amber-950/40 border border-amber-900/40'
                    }`}
                  >
                    {dayInfo.flag} {dayInfo.holiday}
                  </div>
                )}

                {/* Name Day (Namnsdagar, shown in Swedish mode; skip if identical to holiday title) */}
                {dayInfo.nameDay && dayInfo.nameDay !== dayInfo.holiday && isCurrentMonth && (
                  <div 
                    title={`${t('calendar.nameDay')} ${dayInfo.nameDay}`}
                    className="text-[9px] sm:text-[10px] text-slate-500 italic truncate mt-0.5"
                  >
                    {dayInfo.nameDay}
                  </div>
                )}

                {/* Flag day / Cultural day (Swedish mode, deduplicated against holiday label) */}
                {extras.flagDay && extras.flagDay.label !== dayInfo.holiday && isCurrentMonth && (
                  <div title={extras.flagDay.label} className="flex items-center gap-1 text-[9px] text-slate-400 truncate mt-0.5">
                    <Flag className="w-2.5 h-2.5 text-sky-400 flex-shrink-0" strokeWidth={1.6} />
                    <span className="truncate">{extras.flagDay.label}</span>
                  </div>
                )}
                {extras.culturalDay && isCurrentMonth && (
                  <div title={extras.culturalDay.label} className="text-[9px] text-amber-300/90 truncate mt-0.5">
                    {extras.culturalDay.emoji} {extras.culturalDay.label}
                  </div>
                )}
              </div>

              {/* Day Events List */}
              <div className="mt-1.5 space-y-1 overflow-hidden">
                {dayEvents.slice(0, 3).map((event) => {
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
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectEvent(event);
                      }}
                      title={`${event.startTime || ''} ${event.title}`}
                      className={`text-[10px] sm:text-xs px-1.5 py-0.5 rounded truncate border transition hover:brightness-125 flex items-center gap-1 ${
                        isDraggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                      } ${style}`}
                    >
                      <span className="font-mono tabular-nums text-[10px] opacity-75 flex-shrink-0">{event.startTime}</span>
                      {event.recurrence && event.recurrence !== 'none' && (
                        <span title={t('calendar.recurringBadge')} className="inline-flex flex-shrink-0">
                          <Repeat className="w-2.5 h-2.5 opacity-80" />
                        </span>
                      )}
                      <span className="truncate">{event.title}</span>
                    </div>
                  );
                })}
                {dayEvents.length > 3 && (
                  <div className="text-[9px] text-slate-500 font-medium pl-1">
                    +{dayEvents.length - 3} {t('calendar.moreEvents')}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

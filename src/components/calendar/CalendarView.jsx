import React, { useState } from 'react';
import { 
  addMonths, 
  subMonths, 
  addWeeks, 
  subWeeks, 
  addDays, 
  subDays, 
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  format, 
  parseISO 
} from 'date-fns';
import { 
  ChevronLeft, 
  ChevronRight, 
  Plus,
  Search,
  X,
  Link2
} from 'lucide-react';
import MonthView from './MonthView';
import WeekView from './WeekView';
import DayView from './DayView';
import EventModal from './EventModal';
import CalendarSyncModal from '../settings/CalendarSyncModal';
import EnergyBudgetBar from '../dashboard/EnergyBudgetBar';
import { runWithViewTransition } from '../common/ViewTransition.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import { useWorkspace } from '../../contexts/WorkspaceContext.jsx';
import { updateItem } from '../../services/storage.js';
import { calculateDailyEnergyBudget, calculateWeeklyEnergyBudget, resolveEnergyCapacity } from '../../services/energyBudget.ts';
import { capitalizeFirst, getSectionLabel } from '../../utils/formatters.js';
import { expandEventsForRange } from '../../utils/recurrence.js';

export default function CalendarView({ 
  events = [], 
  moods = [], 
  goals = [], 
  notes = [], 
  calendarFeeds = [],
  settings = {},
  userEmail,
  onOpenMoodCheckIn
}) {
  const { t, dateLocale } = useLanguage();
  const { toast } = useFeedback();
  const { openEventInspector } = useWorkspace();
  const [viewMode, setViewMode] = useState(() =>
    ['month', 'week', 'day'].includes(settings?.defaultCalendarView)
      ? settings.defaultCalendarView
      : 'month'
  ); // 'month' | 'week' | 'day'
  const [currentDate, setCurrentDate] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSection, setSelectedSection] = useState('all');

  const sectionFilters = [
    { id: 'all', label: t('calendar.allSections') },
    { id: 'Work', label: getSectionLabel('Work', t) },
    { id: 'Health', label: getSectionLabel('Health', t) },
    { id: 'Activities', label: getSectionLabel('Activities', t) },
    { id: 'Hobbies', label: getSectionLabel('Hobbies', t) },
    { id: 'Production', label: getSectionLabel('Production', t) },
  ];

  // Expand recurring events for the visible range
  let rangeStart;
  let rangeEnd;
  if (viewMode === 'month') {
    rangeStart = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 });
    rangeEnd = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 });
  } else if (viewMode === 'week') {
    rangeStart = startOfWeek(currentDate, { weekStartsOn: 1 });
    rangeEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
  } else {
    rangeStart = currentDate;
    rangeEnd = currentDate;
  }

  const expandedEvents = expandEventsForRange(
    events,
    format(rangeStart, 'yyyy-MM-dd'),
    format(rangeEnd, 'yyyy-MM-dd')
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleEvents = expandedEvents.filter((ev) => {
    const evSection = ev.section === 'Socialize' ? 'Activities' : ev.section;
    const sectionMatch = selectedSection === 'all' || evSection === selectedSection;
    const searchMatch =
      !normalizedQuery ||
      (ev.title || '').toLowerCase().includes(normalizedQuery) ||
      (ev.description || '').toLowerCase().includes(normalizedQuery);
    return sectionMatch && searchMatch;
  });

  const hasActiveFilters = Boolean(normalizedQuery) || selectedSection !== 'all';

  const energyCapacity = resolveEnergyCapacity(settings);
  const calendarEnergyBudget =
    viewMode === 'day'
      ? calculateDailyEnergyBudget(
          expandedEvents.filter((e) => e.date === format(currentDate, 'yyyy-MM-dd')),
          energyCapacity,
          format(currentDate, 'yyyy-MM-dd')
        )
      : calculateWeeklyEnergyBudget(events, currentDate, energyCapacity);

  const switchView = (nextView) => {
    runWithViewTransition(() => setViewMode(nextView));
  };
  
  // Event Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [selectedOccurrenceDate, setSelectedOccurrenceDate] = useState(null);
  const [modalDate, setModalDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  // Navigation handlers
  const handlePrev = () => {
    if (viewMode === 'month') setCurrentDate(subMonths(currentDate, 1));
    else if (viewMode === 'week') setCurrentDate(subWeeks(currentDate, 1));
    else setCurrentDate(subDays(currentDate, 1));
  };

  const handleNext = () => {
    if (viewMode === 'month') setCurrentDate(addMonths(currentDate, 1));
    else if (viewMode === 'week') setCurrentDate(addWeeks(currentDate, 1));
    else setCurrentDate(addDays(currentDate, 1));
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const handleSelectDay = (dateStr) => {
    // Switch to day view for that date with native View Transition
    runWithViewTransition(() => {
      setCurrentDate(parseISO(dateStr));
      setViewMode('day');
    });
  };

  const handleAddEvent = (dateStr) => {
    setSelectedEvent(null);
    setSelectedOccurrenceDate(null);
    setModalDate(dateStr || format(currentDate, 'yyyy-MM-dd'));
    setIsModalOpen(true);
  };

  const handleSelectEvent = (event) => {
    openEventInspector(event);
  };

  const handleMoveEvent = (eventId, targetDate) => {
    if (!eventId || !targetDate) return;
    const baseId = String(eventId).split('__')[0];
    const master = events.find((e) => e.id === baseId);
    if (!master || master.date === targetDate) return;
    if (master.recurrence && master.recurrence !== 'none') return;
    const prevDate = master.date;
    updateItem(userEmail, 'events', baseId, { date: targetDate });
    toast(
      t('eventExtra.movedToast', { title: master.title, date: targetDate }),
      'info',
      4500,
      {
        label: t('common.undo'),
        onClick: () => updateItem(userEmail, 'events', baseId, { date: prevDate }),
      }
    );
  };

  return (
    <>
      <div className="space-y-4">
        {/* Calendar Header Bar */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:flex-wrap items-start lg:items-center justify-between gap-3">
          {/* Navigation & Title */}
          <div className="flex items-center gap-3 min-w-0 flex-wrap sm:flex-nowrap">
            <div className="flex items-center space-x-1 bg-slate-950 border border-slate-800 rounded-lg p-0.5">
              <button
                type="button"
                onClick={handlePrev}
                title={t('calendar.prev')}
                aria-label={t('calendar.prev')}
                className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 transition"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={handleToday}
                className="px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white rounded-md hover:bg-slate-800 transition"
              >
                {t('calendar.today')}
              </button>
              <button
                type="button"
                onClick={handleNext}
                title={t('calendar.next')}
                aria-label={t('calendar.next')}
                className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 transition"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={1.6} />
              </button>
            </div>

            <h2 className="text-lg font-semibold tracking-tight text-white tabular-nums">
              {capitalizeFirst(format(currentDate, viewMode === 'day' ? 'd MMMM yyyy' : 'MMMM yyyy', { locale: dateLocale }))}
            </h2>
          </div>

        {/* View Switchers & Action Button */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-between lg:justify-end">
          {/* View Mode Buttons */}
          <div className="inline-flex bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-xs font-medium flex-shrink-0">
            <button
              type="button"
              onClick={() => switchView('month')}
              className={`px-3 py-1.5 rounded-md transition ${
                viewMode === 'month' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t('calendar.month')}
            </button>
            <button
              type="button"
              onClick={() => switchView('week')}
              className={`px-3 py-1.5 rounded-md transition ${
                viewMode === 'week' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t('calendar.week')}
            </button>
            <button
              type="button"
              onClick={() => switchView('day')}
              className={`px-3 py-1.5 rounded-md transition ${
                viewMode === 'day' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t('calendar.day')}
            </button>
          </div>

          {/* Connected Calendars / Sync Button */}
          <button
            type="button"
            onClick={() => setIsSyncModalOpen(true)}
            title={t('calendarSync.title')}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-950 border border-slate-800 hover:bg-slate-800/70 text-slate-300 hover:text-white text-xs font-medium rounded-lg transition flex-shrink-0"
          >
            <Link2 className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span className="hidden sm:inline">{t('calendarSync.syncBtn')}</span>
          </button>

          {/* New Event Button */}
          <button
            type="button"
            onClick={() => handleAddEvent()}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium rounded-lg transition flex-shrink-0"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span className="hidden sm:inline">{t('calendar.newEvent')}</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder={t('calendar.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-900 border border-slate-800 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={t('calendar.clearFilters')}
              className="absolute right-2.5 top-2 text-slate-500 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {sectionFilters.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedSection(s.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition border ${
                selectedSection === s.id
                  ? 'bg-cyan-500/15 text-cyan-400 border-cyan-500/40'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
              }`}
            >
              {s.label}
            </button>
          ))}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedSection('all');
              }}
              className="px-2 py-1 text-[11px] font-medium text-slate-400 hover:text-white transition"
            >
              {t('calendar.clearFilters')}
            </button>
          )}
        </div>
      </div>

      {/* Energy Budget Bar (daily in Day view, weekly capacity otherwise) */}
      <div className="bento-tile rounded-xl px-4 py-3">
        <EnergyBudgetBar
          budget={calendarEnergyBudget}
          title={viewMode === 'day' ? t('energy.title') : t('energy.weekTitle')}
          compact
        />
      </div>

      {/* Main View Area */}
      {viewMode === 'month' && (
        <MonthView
          currentDate={currentDate}
          events={visibleEvents}
          moods={moods}
          onSelectDay={handleSelectDay}
          onSelectEvent={handleSelectEvent}
          onAddEvent={handleAddEvent}
          onMoveEvent={handleMoveEvent}
        />
      )}

      {viewMode === 'week' && (
        <WeekView
          currentDate={currentDate}
          events={visibleEvents}
          moods={moods}
          onSelectDay={handleSelectDay}
          onSelectEvent={handleSelectEvent}
          onAddEvent={handleAddEvent}
          onMoveEvent={handleMoveEvent}
        />
      )}

      {viewMode === 'day' && (
        <DayView
          currentDate={currentDate}
          events={visibleEvents}
          moods={moods}
          goals={goals}
          notes={notes}
          onAddEvent={handleAddEvent}
          onSelectEvent={handleSelectEvent}
          onOpenMoodCheckIn={onOpenMoodCheckIn}
        />
      )}

      </div>

      {/* Event Add/Edit Modal */}
      <EventModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        selectedDate={modalDate}
        existingEvent={selectedEvent}
        occurrenceDate={selectedOccurrenceDate}
        userEmail={userEmail}
      />

      <CalendarSyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        userEmail={userEmail}
        feeds={calendarFeeds}
      />
    </>
  );
}

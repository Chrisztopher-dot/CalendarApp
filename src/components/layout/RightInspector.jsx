import React, { useState, useMemo, useRef, useEffect, Suspense, lazy } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import {
  X,
  PanelRightClose,
  Sparkles,
  SlidersHorizontal,
  Timer,
  CalendarArrowUp,
  Pencil,
  Trash2,
  Target,
  Smile,
  Mic,
  CornerDownLeft,
  ArrowLeft,
  Clock,
  BookOpen,
  Sun,
  Moon,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useWorkspace } from '../../contexts/WorkspaceContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import { MOOD_LEVELS } from '../../data/moodConstants.js';
import { createItem, updateItem, deleteItem, upsertMoodEntry } from '../../services/storage.js';
import { parseQuickCapture } from '../../services/quickCaptureParser.ts';
import { getDefaultMoodSlot, getSectionLabel, isSealedCapsule } from '../../utils/formatters.js';
import { expandEventsForRange } from '../../utils/recurrence.js';

const LoomAssistantPanel = lazy(() => import('../assistant/LoomAssistantPanel.jsx'));

const SECTION_DOTS = {
  Work: 'bg-blue-400',
  Health: 'bg-emerald-400',
  Activities: 'bg-amber-400',
  Hobbies: 'bg-purple-400',
  Production: 'bg-rose-400',
};

function getActiveSlot(hour) {
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

function EnergyDots({ energy }) {
  const filled = energy === 'draining' ? 3 : energy === 'neutral' ? 2 : 1;
  const activeColor = energy === 'draining' ? 'bg-rose-400' : energy === 'energizing' ? 'bg-emerald-400' : 'bg-slate-400';
  return (
    <span className="inline-flex items-center gap-1" aria-label={energy || 'neutral'}>
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          className={`w-1.5 h-1.5 rounded-full ${i <= filled ? activeColor : 'bg-slate-700'}`}
        />
      ))}
    </span>
  );
}

export default function RightInspector({
  userData,
  userEmail,
  onStartPomodoro,
  onOpenMoodCheckIn,
  onOpenEditEvent,
  onOpenRitual,
  onOpenWeeklyReview,
  onOpenSettings,
}) {
  const { t, dateLocale } = useLanguage();
  const { toast } = useFeedback();
  const {
    inspectorOpen,
    setInspectorOpen,
    inspectorWidth,
    setInspectorWidth,
    inspectorTab,
    setInspectorTab,
    inspectorTarget,
    openEventInspector,
    clearInspectorTarget,
  } = useWorkspace();

  const [scratchText, setScratchText] = useState('');
  const resizingRef = useRef(false);

  // Draggable resize handle (280px - 440px, persisted via WorkspaceContext)
  useEffect(() => {
    const onMove = (e) => {
      if (!resizingRef.current) return;
      const nextWidth = window.innerWidth - e.clientX;
      setInspectorWidth(nextWidth);
    };
    const onUp = () => {
      if (!resizingRef.current) return;
      resizingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [setInspectorWidth]);

  const startResize = (e) => {
    e.preventDefault();
    resizingRef.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  useEffect(() => {
    if (!inspectorOpen) return;
    const handleEscape = (e) => {
      if (e.key === 'Escape' && window.innerWidth < 1024) {
        setInspectorOpen(false);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [inspectorOpen, setInspectorOpen]);

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const activeSlot = getActiveSlot(new Date().getHours());
  const moods = useMemo(() => userData?.moods || [], [userData?.moods]);
  const events = useMemo(() => userData?.events || [], [userData?.events]);
  const goals = useMemo(() => userData?.goals || [], [userData?.goals]);
  const notes = useMemo(() => userData?.notes || [], [userData?.notes]);
  const media = useMemo(() => userData?.media || [], [userData?.media]);

  const activeMoodEntry = moods.find((m) => m.date === todayStr && m.slot === activeSlot) || null;
  const parsedScratch = useMemo(() => parseQuickCapture(scratchText), [scratchText]);

  const handleScratchSubmit = (e) => {
    e.preventDefault();
    if (!scratchText.trim() || !userEmail) return;
    if (parsedScratch.kind === 'event') {
      const created = createItem(userEmail, 'events', {
        title: parsedScratch.title,
        date: parsedScratch.date,
        startTime: parsedScratch.startTime,
        endTime: parsedScratch.endTime,
        section: parsedScratch.section,
        energy: 'neutral',
        description: t('ia.quickCaptureSavedDesc'),
      });
      toast(t('assistantExtra.eventCreated'), 'info', 5000, {
        label: t('common.undo'),
        onClick: () => deleteItem(userEmail, 'events', created.id),
      });
    } else if (parsedScratch.kind === 'mood') {
      const slot = getDefaultMoodSlot(moods, parsedScratch.date);
      const score = parsedScratch.moodScore || 4;
      const existing = moods.find((m) => m.date === parsedScratch.date && m.slot === slot);
      const saved = upsertMoodEntry(
        userEmail,
        {
          date: parsedScratch.date,
          slot,
          score,
          activities: [],
          note: parsedScratch.content === scratchText.trim() && parsedScratch.moodScore ? '' : parsedScratch.content,
        },
        existing?.id || null
      );
      toast(t('assistantExtra.moodLogged', { score }), 'info', 5000, {
        label: t('common.undo'),
        onClick: () => {
          if (existing) upsertMoodEntry(userEmail, existing, saved.id);
          else deleteItem(userEmail, 'moods', saved.id);
        },
      });
    } else {
      const created = createItem(userEmail, 'notes', {
        title: parsedScratch.title.slice(0, 64),
        date: parsedScratch.date,
        section: parsedScratch.section,
        content: parsedScratch.content,
      });
      toast(t('assistantExtra.savedJournal'), 'info', 5000, {
        label: t('common.undo'),
        onClick: () => deleteItem(userEmail, 'notes', created.id),
      });
    }
    setScratchText('');
  };

  const handleQuickMoodScore = (score) => {
    if (!userEmail) return;
    const existing = moods.find((m) => m.date === todayStr && m.slot === activeSlot);
    const saved = upsertMoodEntry(
      userEmail,
      {
        date: todayStr,
        slot: activeSlot,
        score,
        activities: existing?.activities || [],
        note: existing?.note || '',
      },
      existing?.id || null
    );
    toast(t('assistantExtra.moodLogged', { score }), 'info', 5000, {
      label: t('common.undo'),
      onClick: () => {
        if (existing) upsertMoodEntry(userEmail, existing, saved.id);
        else deleteItem(userEmail, 'moods', saved.id);
      },
    });
  };

  const inspectedEvent = useMemo(() => {
    if (inspectorTarget?.kind !== 'event') return null;
    const targetEv = inspectorTarget.event;
    const rawId = String(targetEv?.originalEvent?.id || targetEv?.id || '').split('__')[0];
    const master = events.find((e) => e.id === rawId);
    if (!master) return targetEv;
    const isRecurring = Boolean(targetEv?.isRecurringInstance || (master.recurrence && master.recurrence !== 'none'));
    return {
      ...master,
      date: targetEv?.date || master.date,
      isRecurringInstance: Boolean(targetEv?.isRecurringInstance),
      isRecurring,
      originalEvent: master,
    };
  }, [inspectorTarget, events]);

  const linkedGoal = useMemo(() => {
    if (!inspectedEvent) return null;
    return goals.find((g) => !g.completed && g.section === inspectedEvent.section) || null;
  }, [inspectedEvent, goals]);

  const dayData = useMemo(() => {
    if (inspectorTarget?.kind !== 'day') return null;
    const ds = inspectorTarget.dateStr;
    return {
      dateStr: ds,
      moods: moods.filter((m) => m.date === ds),
      events: expandEventsForRange(events, ds, ds).sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || ''))),
      notes: notes.filter((n) => n.date === ds && !isSealedCapsule(n) && !n.archived),
      media: media.filter((p) => p.date === ds),
    };
  }, [inspectorTarget, moods, events, notes, media]);

  const handleMoveTomorrow = (ev) => {
    if (!userEmail || !ev?.id) return;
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

  const handleDeleteEvent = (ev) => {
    if (!userEmail || !ev?.id) return;
    const baseId = String(ev.originalEvent?.id || ev.id).split('__')[0];
    const master = events.find((x) => x.id === baseId);
    if (!master) return;
    const snapshot = { ...master };
    deleteItem(userEmail, 'events', baseId);
    clearInspectorTarget();
    toast(t('eventExtra.deletedToast'), 'info', 5000, {
      label: t('common.undo'),
      onClick: () => createItem(userEmail, 'events', snapshot),
    });
  };

  const paneContent = (
    <div className="flex flex-col h-full min-h-0 bg-slate-900">
      {/* Aligned 48px Top Header */}
      <div className="h-12 px-3 border-b border-slate-800 flex items-center justify-between gap-2 flex-shrink-0">
        <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-950/60 border border-slate-800">
          <button
            type="button"
            onClick={() => setInspectorTab('context')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
              inspectorTab === 'context' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" strokeWidth={1.5} />
            <span>{t('workspace.inspectorTab')}</span>
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('assistant')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
              inspectorTab === 'assistant' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3 h-3 text-sky-400" strokeWidth={1.5} />
            <span>{t('workspace.assistantTab')}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setInspectorOpen(false)}
          title={t('workspace.hideInspector')}
          aria-label={t('workspace.hideInspector')}
          className="p-1.5 rounded-md text-slate-500 hover:text-slate-200 hover:bg-slate-800/60 transition"
        >
          <PanelRightClose className="hidden lg:block w-3.5 h-3.5" strokeWidth={1.5} />
          <X className="lg:hidden w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>

      {/* Body */}
      {inspectorTab === 'assistant' ? (
        <div className="flex-1 min-h-0">
          <Suspense fallback={<div className="p-4 text-xs text-slate-500">{t('assistant.thinking')}</div>}>
            <LoomAssistantPanel
              isOpen={true}
              embedded={true}
              onClose={() => setInspectorTab('context')}
              userData={userData}
              userEmail={userEmail}
              onStartPomodoro={onStartPomodoro}
              onOpenRitual={onOpenRitual}
              onOpenWeeklyReview={onOpenWeeklyReview}
              onOpenSettings={onOpenSettings}
            />
          </Suspense>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto divide-y divide-slate-800/80">
          {/* EVENT INSPECTOR */}
          {inspectedEvent && (
            <section className="p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={clearInspectorTarget}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-200 transition"
                >
                  <ArrowLeft className="w-3 h-3" strokeWidth={1.5} />
                  <span>{t('workspace.backToToday')}</span>
                </button>
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                  {t('workspace.eventDetails')}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  <span className={`w-2 h-2 rounded-full ${SECTION_DOTS[inspectedEvent.section] || 'bg-slate-500'}`} />
                  <span>{getSectionLabel(inspectedEvent.section, t)}</span>
                  <span>·</span>
                  <EnergyDots energy={inspectedEvent.energy} />
                  <span>{t(`energy.${inspectedEvent.energy || 'neutral'}`)}</span>
                </div>
                <h3 className="text-[15px] font-semibold tracking-tight text-white leading-snug">
                  {inspectedEvent.title}
                </h3>
                <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-400">
                  <Clock className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.5} />
                  <span>{inspectedEvent.date}</span>
                  {inspectedEvent.startTime && (
                    <>
                      <span>·</span>
                      <span>{inspectedEvent.startTime}{inspectedEvent.endTime ? `–${inspectedEvent.endTime}` : ''}</span>
                    </>
                  )}
                </div>
              </div>

              {inspectedEvent.description && (
                <p className="text-xs text-slate-400 leading-relaxed whitespace-pre-wrap border-t border-slate-800/70 pt-3">
                  {inspectedEvent.description}
                </p>
              )}

              <div className="border-t border-slate-800/70 pt-3 space-y-1">
                <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                  {t('workspace.linkedGoal')}
                </div>
                {linkedGoal ? (
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-200">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <Target className="w-3.5 h-3.5 text-sky-400 flex-shrink-0" strokeWidth={1.5} />
                      <span className="truncate">{linkedGoal.title}</span>
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400">{linkedGoal.progress || 0}%</span>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">{t('workspace.noGoalLinked')}</p>
                )}
              </div>

              <div className="space-y-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => onStartPomodoro?.({ title: inspectedEvent.title, section: inspectedEvent.section || 'Work' })}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition"
                >
                  <Timer className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>{t('workspace.startFocus25')}</span>
                </button>
                <div className={`grid gap-1.5 ${inspectedEvent.isRecurring ? 'grid-cols-2' : 'grid-cols-3'}`}>
                  {!inspectedEvent.isRecurring && (
                    <button
                      type="button"
                      onClick={() => handleMoveTomorrow(inspectedEvent)}
                      title={t('workspace.moveTomorrow')}
                      className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-slate-800 hover:bg-slate-800/50 text-[11px] text-slate-300 transition"
                    >
                      <CalendarArrowUp className="w-3 h-3" strokeWidth={1.5} />
                      <span className="truncate">+1d</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenEditEvent?.(inspectedEvent)}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-slate-800 hover:bg-slate-800/50 text-[11px] text-slate-300 transition"
                  >
                    <Pencil className="w-3 h-3" strokeWidth={1.5} />
                    <span>{t('workspace.editEvent')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteEvent(inspectedEvent)}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-slate-800 hover:bg-rose-950/50 hover:text-rose-300 text-[11px] text-slate-400 transition"
                  >
                    <Trash2 className="w-3 h-3" strokeWidth={1.5} />
                    <span className="sr-only">{t('common.remove')}</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* DAY INSPECTOR (from Mood Curve) */}
          {dayData && (
            <section className="p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={clearInspectorTarget}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-200 transition"
                >
                  <ArrowLeft className="w-3 h-3" strokeWidth={1.5} />
                  <span>{t('workspace.backToToday')}</span>
                </button>
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                  {t('workspace.dayDetails')}
                </span>
              </div>

              <div className="space-y-0.5">
                <div className="text-xs font-mono tabular-nums text-sky-400">{dayData.dateStr}</div>
                <h3 className="text-[15px] font-semibold tracking-tight text-white capitalize">
                  {format(parseISO(dayData.dateStr), 'EEEE d MMMM', { locale: dateLocale })}
                </h3>
              </div>

              {/* Day Moods */}
              <div className="space-y-1.5 border-t border-slate-800/70 pt-3">
                <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                  {t('stats.moodLogsCount')}
                </div>
                {dayData.moods.length === 0 ? (
                  <p className="text-xs text-slate-500">—</p>
                ) : (
                  <div className="divide-y divide-slate-800/60">
                    {dayData.moods.map((m) => (
                      <div key={m.id} className="py-1.5 space-y-0.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300">{t(`mood.${m.slot}`)}</span>
                          <span className="font-mono tabular-nums text-sky-400">{m.score}/5</span>
                        </div>
                        {m.note && <p className="text-[11px] text-slate-500 line-clamp-2">{m.note}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Day Events */}
              {dayData.events.length > 0 && (
                <div className="space-y-1.5 border-t border-slate-800/70 pt-3">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                    {t('calendar.dailySchedule')}
                  </div>
                  <div className="divide-y divide-slate-800/60">
                    {dayData.events.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => openEventInspector(ev)}
                        className="w-full py-1.5 flex items-center justify-between gap-2 text-left hover:bg-slate-800/40 rounded px-1 -mx-1 transition"
                      >
                        <span className="text-xs text-slate-200 truncate">{ev.title}</span>
                        <span className="text-[10px] font-mono tabular-nums text-slate-500 flex-shrink-0">{ev.startTime}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Day Notes */}
              {dayData.notes.length > 0 && (
                <div className="space-y-1.5 border-t border-slate-800/70 pt-3">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <BookOpen className="w-3 h-3" strokeWidth={1.5} />
                    <span>{t('stats.dayNotesTitle')}</span>
                  </div>
                  <div className="space-y-2">
                    {dayData.notes.map((n) => (
                      <div key={n.id} className="space-y-0.5">
                        <div className="text-xs font-medium text-slate-200">{n.title}</div>
                        <p className="text-[11px] text-slate-500 line-clamp-3">{n.content}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Day Photos */}
              {dayData.media.length > 0 && (
                <div className="space-y-1.5 border-t border-slate-800/70 pt-3">
                  <div className="grid grid-cols-3 gap-1.5">
                    {dayData.media.map((p) => (
                      <img
                        key={p.id}
                        src={p.thumbnailUrl || p.dataUrl}
                        alt={p.title}
                        className="w-full h-14 object-cover rounded-md border border-slate-800"
                      />
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* DEFAULT: Active Mood Slot Check-in + Quick Capture Scratchpad */}
          {!inspectedEvent && !dayData && (
            <>
              <section className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    <Smile className="w-3.5 h-3.5 text-sky-400" strokeWidth={1.5} />
                    <span>{t(`mood.${activeSlot}`)}</span>
                  </span>
                  {activeMoodEntry && (
                    <span className="font-mono tabular-nums text-xs font-medium text-sky-400">
                      {activeMoodEntry.score}/5
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {MOOD_LEVELS.map((lvl) => {
                    const selected = activeMoodEntry?.score === lvl.score;
                    return (
                      <button
                        key={lvl.score}
                        type="button"
                        onClick={() => handleQuickMoodScore(lvl.score)}
                        title={`${lvl.score}/5`}
                        aria-pressed={selected}
                        className={`py-2 rounded-xl border text-base transition hover:scale-105 active:scale-95 ${
                          selected
                            ? 'bg-sky-500/18 border-sky-400/50 shadow-sm mood-choice-active'
                            : 'bg-slate-950/50 border-slate-800 hover:bg-slate-800/60'
                        }`}
                      >
                        {lvl.emoji}
                      </button>
                    );
                  })}
                </div>

                {activeMoodEntry?.note && (
                  <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
                    “{activeMoodEntry.note}”
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => onOpenMoodCheckIn?.(todayStr, activeSlot)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 hover:bg-slate-800/50 text-xs font-medium text-slate-300 transition"
                >
                  <Mic className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.5} />
                  <span>{t('ia.addVoiceOrNote')}</span>
                </button>
              </section>

              <section className="p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    {t('workspace.scratchpadTitle')}
                  </span>
                  <kbd className="loom-kbd">⌘J</kbd>
                </div>

                <form onSubmit={handleScratchSubmit} className="space-y-2">
                  <textarea
                    rows={3}
                    value={scratchText}
                    onChange={(e) => setScratchText(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        handleScratchSubmit(e);
                      }
                    }}
                    placeholder={t('workspace.scratchpadPlaceholder')}
                    className="w-full px-3 py-2 text-xs bg-slate-950/60 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500 resize-none"
                  />

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      {scratchText.trim() ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono tabular-nums font-medium border min-w-0 truncate ${
                            parsedScratch.kind === 'event'
                              ? 'bg-sky-500/12 border-sky-400/25 text-sky-300'
                              : parsedScratch.kind === 'mood'
                              ? 'bg-amber-500/12 border-amber-400/25 text-amber-300'
                              : 'bg-purple-500/12 border-purple-400/25 text-purple-300'
                          }`}
                        >
                          {`${parsedScratch.kind} · ${parsedScratch.date}${parsedScratch.kind === 'event' ? ` ${parsedScratch.startTime}` : ''}`}
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono tabular-nums text-slate-500">⌘ Enter</span>
                      )}
                      <button
                        type="submit"
                        disabled={!scratchText.trim()}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 disabled:opacity-35 text-white text-[11px] font-semibold transition whitespace-nowrap flex-shrink-0 shadow-sm"
                      >
                        <span>{t('common.add')}</span>
                        <CornerDownLeft className="w-3 h-3" strokeWidth={1.75} />
                      </button>
                    </div>
                    {!scratchText.trim() && (
                      <p className="text-[10.5px] text-slate-500 leading-snug">
                        {t('workspace.scratchpadHint')}
                      </p>
                    )}
                  </div>
                </form>
              </section>

              {/* One-click access to rituals & weekly review */}
              <section className="p-4 space-y-2">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenRitual?.(new Date().getHours() < 15 ? 'morning' : 'evening')}
                    className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-medium transition ${
                      new Date().getHours() < 15
                        ? 'bg-amber-500/12 border-amber-400/25 hover:bg-amber-500/20 text-amber-300'
                        : 'bg-indigo-500/12 border-indigo-400/25 hover:bg-indigo-500/20 text-indigo-300'
                    }`}
                  >
                    {new Date().getHours() < 15 ? (
                      <Sun className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" strokeWidth={1.7} />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" strokeWidth={1.7} />
                    )}
                    <span className="truncate">{new Date().getHours() < 15 ? t('ritual.morningBtn') : t('ritual.eveningBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenWeeklyReview?.()}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-emerald-500/12 border border-emerald-400/25 hover:bg-emerald-500/20 text-[11px] font-medium text-emerald-300 transition"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" strokeWidth={1.7} />
                    <span className="truncate">{t('weeklyReview.openBtn')}</span>
                  </button>
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );

  if (!inspectorOpen) return null;

  return (
    <>
      {/* Desktop Persistent Resizable Pane (lg+) */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t('workspace.resizeInspector')}
        onPointerDown={startResize}
        className="hidden lg:block w-1 -ml-0.5 cursor-col-resize hover:bg-sky-500/40 active:bg-sky-500/60 transition-colors flex-shrink-0 z-20"
      />
      <aside
        aria-label={t('workspace.inspectorTab')}
        style={{ width: inspectorWidth }}
        className="hidden lg:flex lg:flex-col h-full border-l border-slate-800 flex-shrink-0 overflow-hidden"
      >
        {paneContent}
      </aside>

      {/* Mobile / Tablet Bottom Slide-Over Sheet (< lg) */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('workspace.inspectorTab')}
        className="lg:hidden fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-sm flex items-end"
        onClick={() => setInspectorOpen(false)}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full h-[80dvh] max-h-[640px] rounded-t-xl border-t border-slate-800 overflow-hidden flex flex-col animate-fade-in pb-[env(safe-area-inset-bottom)]"
        >
          {paneContent}
        </div>
      </div>
    </>
  );
}

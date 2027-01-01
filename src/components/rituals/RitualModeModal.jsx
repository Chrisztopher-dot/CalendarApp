import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  Sun,
  Moon,
  Clock,
  CheckCircle2,
  Circle,
  ArrowRight,
  Mic,
  MicOff,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { buildRitualSnapshot } from '../../services/ritualUtils.ts';
import { createItem, updateItem, upsertMoodEntry, saveUserData } from '../../services/storage.js';
import { MOOD_LEVELS } from '../../data/moodConstants.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import { translateOrFallback } from '../../utils/formatters.js';
import { useFocusTrap } from '../common/useFocusTrap.js';

export default function RitualModeModal({ isOpen, onClose, initialMode = 'morning', userData, userEmail }) {
  const { t, bcp47 } = useLanguage();
  const { daylight } = useTheme();
  const { toast } = useFeedback();

  const [mode, setMode] = useState(initialMode);
  const [focusText, setFocusText] = useState('');
  const [journalText, setJournalText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  const dialogRef = useRef(null);
  useFocusTrap(isOpen, dialogRef, { autoFocus: true });

  const SpeechRecognitionAPI =
    typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

  const snapshot = useMemo(() => buildRitualSnapshot(userData || {}), [userData]);

  useEffect(() => {
    if (!isOpen) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
        setIsListening(false);
      }
      return;
    }
    setMode(initialMode === 'evening' ? 'evening' : 'morning');
    setFocusText(snapshot.focusIntention || '');
    setJournalText('');
  }, [isOpen, initialMode]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  if (!isOpen) return null;

  const currentSlot = mode === 'morning' ? 'morning' : 'evening';
  const loggedMoodForSlot = snapshot.todayMoods.find((m) => m.slot === currentSlot) || null;

  const handleQuickMood = (score) => {
    if (!userEmail) return;
    upsertMoodEntry(
      userEmail,
      {
        date: snapshot.todayStr,
        slot: currentSlot,
        score,
        activities: loggedMoodForSlot?.activities || [],
        note: loggedMoodForSlot?.note || '',
      },
      loggedMoodForSlot?.id || null
    );
    toast(t('mood.saveMood'), 'success');
  };

  const handleSaveFocus = (e) => {
    e.preventDefault();
    if (!userData || !userEmail) return;
    saveUserData(userEmail, {
      ...userData,
      settings: {
        ...(userData.settings || {}),
        dailyFocus: {
          ...(userData.settings?.dailyFocus || {}),
          [snapshot.todayStr]: focusText.trim(),
        },
      },
    });
    toast(t('ritual.focusSaved'), 'success');
  };

  const handleToggleHabit = (habit) => {
    const dates = Array.isArray(habit.completedDates) ? habit.completedDates : [];
    const done = dates.includes(snapshot.todayStr);
    const nextDates = done ? dates.filter((d) => d !== snapshot.todayStr) : [...dates, snapshot.todayStr];
    updateItem(userEmail, 'habits', habit.id, { completedDates: nextDates });
  };

  const handleVoiceNote = () => {
    if (!SpeechRecognitionAPI) return;
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      setIsListening(false);
      return;
    }
    try {
      const rec = new SpeechRecognitionAPI();
      recognitionRef.current = rec;
      rec.lang = bcp47;
      rec.interimResults = false;
      setIsListening(true);
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || '';
        if (transcript) setJournalText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      };
      rec.onerror = () => {
        recognitionRef.current = null;
        setIsListening(false);
      };
      rec.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
      };
      rec.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
    }
  };

  const handleSaveEveningJournal = (e) => {
    e.preventDefault();
    if (!journalText.trim() || !userEmail) return;
    createItem(userEmail, 'notes', {
      title: t('ritualExtra.eveningNoteTitle', { date: snapshot.todayStr }),
      section: 'Health',
      date: snapshot.todayStr,
      content: journalText.trim(),
    });
    setJournalText('');
    toast(t('ritual.journalSaved'), 'success');
  };

  const handleRolloverEvent = (ev) => {
    const prevDate = ev.date;
    updateItem(userEmail, 'events', ev.id, { date: snapshot.tomorrowStr });
    toast(
      `${ev.title} → ${snapshot.tomorrowStr}`,
      'info',
      4500,
      {
        label: t('common.undo'),
        onClick: () => updateItem(userEmail, 'events', ev.id, { date: prevDate }),
      }
    );
  };

  const handleRolloverAll = () => {
    if (!userData || !userEmail || snapshot.rolloverCandidates.length === 0) return;
    const ids = new Set(snapshot.rolloverCandidates.map((e) => e.id));
    const prevEvents = userData.events || [];
    const nextEvents = prevEvents.map((e) =>
      ids.has(e.id) ? { ...e, date: snapshot.tomorrowStr, updatedAt: new Date().toISOString() } : e
    );
    saveUserData(userEmail, { ...userData, events: nextEvents });
    toast(
      `${snapshot.rolloverCandidates.length} → ${snapshot.tomorrowStr}`,
      'info',
      5000,
      {
        label: t('common.undo'),
        onClick: () => saveUserData(userEmail, { ...userData, events: prevEvents }),
      }
    );
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'morning' ? t('ritual.morningTitle') : t('ritual.eveningTitle')}
      className="fixed inset-0 z-[90] overflow-y-auto bg-slate-950/80 backdrop-blur-xl"
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4 sm:p-8">
        <div
          onClick={(e) => e.stopPropagation()}
          className="loom-glass w-full max-w-2xl rounded-xl p-6 sm:p-8 space-y-6 animate-fade-in"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Loom Ritual · {snapshot.todayStr}</span>
              </div>
              <h2 className="text-2xl font-bold text-white tracking-tight">
                {mode === 'morning' ? t('ritual.morningTitle') : t('ritual.eveningTitle')}
              </h2>
              <p className="text-xs text-slate-400">
                {mode === 'morning' ? t('ritual.morningSub') : t('ritual.eveningSub')}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('backup.close')}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Mode Tabs + Solar Pill */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-xl bg-slate-950/80 border border-slate-800">
              <button
                type="button"
                onClick={() => setMode('morning')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  mode === 'morning' ? 'bg-sky-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>{t('ritual.morningBtn')}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('evening')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  mode === 'evening' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>{t('ritual.eveningBtn')}</span>
              </button>
            </div>

            {daylight && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-3 py-1 rounded-full bg-amber-950/40 text-amber-300 border border-amber-500/30">
                <Sun className="w-3.5 h-3.5" />
                <span>
                  {daylight.city}: {daylight.sunrise}–{daylight.sunset} ({daylight.daylightLabel})
                </span>
              </span>
            )}
          </div>

          {mode === 'morning' ? (
            <div className="space-y-5">
              {/* Top 3 Events */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {t('ritual.topEvents')}
                </h3>
                {snapshot.topEvents.length === 0 ? (
                  <p className="text-xs text-slate-500 p-4 rounded-xl bg-slate-950/50 border border-slate-800">
                    {t('ritual.noEvents')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {snapshot.topEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{ev.title}</div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3" />
                            <span>{ev.startTime || '—'} – {ev.endTime || '—'}</span>
                          </div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 whitespace-nowrap">
                          {t(`energy.${ev.energy || 'neutral'}`)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Today's Focus Intention */}
              <form onSubmit={handleSaveFocus} className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {t('ritual.focusLabel')}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={focusText}
                    onChange={(e) => setFocusText(e.target.value)}
                    placeholder={t('ritual.focusPlaceholder')}
                    className="flex-1 px-3.5 py-2.5 text-xs bg-slate-950 border border-slate-800 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition whitespace-nowrap"
                  >
                    {t('ritual.saveFocus')}
                  </button>
                </div>
              </form>

              {/* Quick Mood Check-in */}
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {t('ritual.quickMood')}
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {MOOD_LEVELS.map((m) => {
                    const active = loggedMoodForSlot?.score === m.score;
                    return (
                      <button
                        key={m.score}
                        type="button"
                        onClick={() => handleQuickMood(m.score)}
                        className={`flex flex-col items-center p-2.5 rounded-xl border transition ${
                          active
                            ? 'bg-slate-800 border-sky-400 mood-choice-active'
                            : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <span className="text-2xl">{m.emoji}</span>
                        <span className="text-[10px] text-slate-300 mt-1 whitespace-nowrap">
                          {translateOrFallback(t, `mood.scoreLevels.${m.score}.label`, m.label)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Remaining Habits */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {t('ritual.pendingHabits')} ({snapshot.pendingHabits.length})
                </h3>
                {snapshot.habits.length === 0 || snapshot.pendingHabits.length === 0 ? (
                  <p className="text-xs text-emerald-400 p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30">
                    {t('ritual.allHabitsDone')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {snapshot.pendingHabits.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => handleToggleHabit(h)}
                        className="w-full flex items-center gap-2.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-emerald-500/40 text-left transition"
                      >
                        <Circle className="w-4 h-4 text-slate-500 flex-shrink-0" />
                        <span className="text-xs font-medium text-white">{h.title}</span>
                      </button>
                    ))}
                  </div>
                )}
                {snapshot.completedHabits.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {snapshot.completedHabits.map((h) => (
                      <span
                        key={h.id}
                        className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/40 text-emerald-300 border border-emerald-500/25"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {h.title}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Evening Voice / Text Journal */}
              <form onSubmit={handleSaveEveningJournal} className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
                  <span>{t('ritual.journalLabel')}</span>
                </label>
                <div className="flex gap-2 items-start">
                  <textarea
                    rows={2}
                    value={journalText}
                    onChange={(e) => setJournalText(e.target.value)}
                    placeholder={t('ritual.journalPlaceholder')}
                    className="flex-1 px-3.5 py-2.5 text-xs bg-slate-950 border border-slate-800 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                  {SpeechRecognitionAPI && (
                    <button
                      type="button"
                      onClick={handleVoiceNote}
                      aria-label={t('moodExtra.dictate')}
                      aria-pressed={isListening}
                      className={`p-2.5 rounded-xl border transition ${
                        isListening
                          ? 'bg-rose-600 border-rose-500 text-white animate-pulse'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-sky-400'
                      }`}
                    >
                      {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                  )}
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!journalText.trim()}
                    className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold transition"
                  >
                    {t('ritual.saveJournal')}
                  </button>
                </div>
              </form>

              {/* 1-Click Rollover to Tomorrow */}
              <div className="space-y-2.5 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {t('ritual.rolloverTitle')}
                  </h3>
                  {snapshot.rolloverCandidates.length > 1 && (
                    <button
                      type="button"
                      onClick={handleRolloverAll}
                      className="text-[11px] font-semibold text-sky-400 hover:underline"
                    >
                      {t('ritual.rolloverAllBtn')}
                    </button>
                  )}
                </div>

                {snapshot.rolloverCandidates.length === 0 ? (
                  <p className="text-xs text-slate-500">{t('ritual.noRollover')}</p>
                ) : (
                  <div className="space-y-1.5">
                    {snapshot.rolloverCandidates.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950/60 border border-slate-800"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-white truncate">{ev.title}</div>
                          <div className="text-[10px] text-slate-500">{ev.startTime || '—'} – {ev.endTime || '—'}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRolloverEvent(ev)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium transition whitespace-nowrap"
                        >
                          <span>{t('ritual.rolloverBtn')}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

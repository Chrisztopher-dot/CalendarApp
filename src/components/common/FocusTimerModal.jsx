import React, { useState, useEffect, useCallback, useRef } from 'react';
import { X, Play, Pause, RotateCcw, Timer, Maximize2, Minimize2, BookOpen, Volume2, VolumeX } from 'lucide-react';
import { createItem, deleteItem } from '../../services/storage.js';
import { AmbientAudioController, isWebAudioSupported } from '../../services/ambientAudio.ts';
import { getLocalTodayStr } from '../../utils/formatters.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from './FeedbackContext.jsx';
import { useWorkspace } from '../../contexts/WorkspaceContext.jsx';

const WORK_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

export default function FocusTimerModal({ isOpen, onClose, goalTitle = '', section = 'Work', userEmail }) {
  const { t } = useLanguage();
  const { toast } = useFeedback();
  const { setActiveFocus } = useWorkspace();
  const [mode, setMode] = useState('focus'); // 'focus' | 'break'
  const [secondsLeft, setSecondsLeft] = useState(WORK_SECONDS);
  const [running, setRunning] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [quickNote, setQuickNote] = useState('');
  const [ambientPreset, setAmbientPreset] = useState('off'); // 'off' | 'rain' | 'brown'
  const [ambientVolume, setAmbientVolume] = useState(0.35);
  const endTimestampRef = useRef(null);
  const audioRef = useRef(null);
  const audioSupported = isWebAudioSupported();

  const stopAmbientAudio = useCallback(() => {
    audioRef.current?.stop();
    setAmbientPreset('off');
  }, []);

  const handleSelectAmbient = (nextPreset) => {
    if (!audioRef.current) {
      audioRef.current = new AmbientAudioController();
    }
    setAmbientPreset(nextPreset);
    if (nextPreset === 'off') {
      audioRef.current.stop();
    } else {
      audioRef.current.start(nextPreset, ambientVolume);
    }
  };

  const handleVolumeChange = (e) => {
    const nextVol = Number(e.target.value);
    setAmbientVolume(nextVol);
    if (audioRef.current && ambientPreset !== 'off') {
      audioRef.current.setVolume(nextVol);
    }
  };

  useEffect(() => () => {
    audioRef.current?.dispose();
    audioRef.current = null;
  }, []);

  const handleSessionComplete = useCallback(() => {
    setRunning(false);
    endTimestampRef.current = null;
    if (mode === 'focus' && userEmail) {
      const now = new Date();
      const todayStr = getLocalTodayStr(now);
      const end = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const startDate = new Date(now.getTime() - WORK_SECONDS * 1000);
      const startDateStr = getLocalTodayStr(startDate);
      // Avoid endTime < startTime when a focus session spans midnight
      const start =
        startDateStr !== todayStr
          ? '00:00'
          : `${String(startDate.getHours()).padStart(2, '0')}:${String(startDate.getMinutes()).padStart(2, '0')}`;
      createItem(userEmail, 'events', {
        title: goalTitle ? `⏱️ ${goalTitle} (25m)` : '⏱️ Focus Session (25m)',
        date: todayStr,
        startTime: start,
        endTime: end,
        section,
        energy: 'neutral',
        description: t('focusTimer.loggedDesc'),
      });
      toast(t('focusTimer.doneToast'), 'success');
    }
    const nextMode = mode === 'focus' ? 'break' : 'focus';
    setMode(nextMode);
    setSecondsLeft(nextMode === 'focus' ? WORK_SECONDS : BREAK_SECONDS);
    setActiveFocus(null);
  }, [mode, goalTitle, section, userEmail, t, toast, setActiveFocus]);

  // Publish live progress to the global 2px top hairline bar
  useEffect(() => {
    const totalSeconds = mode === 'focus' ? WORK_SECONDS : BREAK_SECONDS;
    if (running) {
      setActiveFocus({
        title: goalTitle,
        section,
        mode,
        secondsLeft,
        totalSeconds,
        running: true,
      });
    } else if (secondsLeft < totalSeconds && secondsLeft > 0) {
      setActiveFocus({
        title: goalTitle,
        section,
        mode,
        secondsLeft,
        totalSeconds,
        running: false,
      });
    } else {
      setActiveFocus(null);
    }
  }, [running, secondsLeft, mode, goalTitle, section, setActiveFocus]);

  useEffect(() => () => setActiveFocus(null), [setActiveFocus]);

  // Reset timer only when closed AND idle at start/completed (not mid-session)
  useEffect(() => {
    const totalSeconds = mode === 'focus' ? WORK_SECONDS : BREAK_SECONDS;
    if (!isOpen && !running && (secondsLeft === totalSeconds || secondsLeft === 0)) {
      setZenMode(false);
      setQuickNote('');
      stopAmbientAudio();
      endTimestampRef.current = null;
      setMode('focus');
      setSecondsLeft(WORK_SECONDS);
    }
  }, [isOpen, running, mode, secondsLeft, stopAmbientAudio]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Wall-clock driven countdown prevents drift when browser tabs throttle timers
  useEffect(() => {
    if (!running) {
      endTimestampRef.current = null;
      return undefined;
    }
    if (!endTimestampRef.current) {
      endTimestampRef.current = Date.now() + secondsLeft * 1000;
    }
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endTimestampRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
    };
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (running && secondsLeft === 0) {
      handleSessionComplete();
    }
  }, [running, secondsLeft, handleSessionComplete]);

  if (!isOpen) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const switchMode = (nextMode) => {
    setRunning(false);
    endTimestampRef.current = null;
    setMode(nextMode);
    setSecondsLeft(nextMode === 'focus' ? WORK_SECONDS : BREAK_SECONDS);
  };

  const handleLogFocusNote = (e) => {
    e.preventDefault();
    const content = quickNote.trim();
    if (!content || !userEmail) return;
    const todayStr = getLocalTodayStr();
    const created = createItem(userEmail, 'notes', {
      title: goalTitle ? `${t('focusTimer.title')}: ${goalTitle}` : `${t('focusTimer.title')} (${todayStr})`,
      date: todayStr,
      section,
      content,
    });
    setQuickNote('');
    toast(t('assistantExtra.savedJournal'), 'info', 6000, {
      label: t('common.undo'),
      onClick: () => deleteItem(userEmail, 'notes', created.id),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={zenMode ? t('ia.zenModeActive') : t('focusTimer.title')}
      className={`fixed inset-0 flex items-center justify-center p-4 transition-all ${
        zenMode
          ? 'z-[120] bg-slate-950/95 backdrop-blur-2xl'
          : 'z-50 bg-slate-950/80 backdrop-blur-sm'
      }`}
      onClick={zenMode ? undefined : onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full rounded-xl p-6 text-center space-y-5 animate-fade-in transition-all ${
          zenMode
            ? 'max-w-lg bg-transparent border border-slate-800/50 py-10'
            : 'loom-glass max-w-sm'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-wider">
            <Timer className="w-4 h-4" />
            <span>{zenMode ? t('ia.zenModeActive') : t('focusTimer.title')}</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZenMode((z) => !z)}
              title={zenMode ? t('ia.exitZen') : t('ia.enterZen')}
              aria-label={zenMode ? t('ia.exitZen') : t('ia.enterZen')}
              className="p-1.5 text-slate-400 hover:text-sky-400 rounded-lg hover:bg-slate-800/80 transition"
            >
              {zenMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('backup.close')}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800/80"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {goalTitle && (
          <div className={`font-medium text-slate-300 truncate ${zenMode ? 'text-base' : 'text-xs'}`}>
            {goalTitle}
          </div>
        )}

        <div className="inline-flex bg-slate-950 border border-slate-800 rounded-xl p-1 text-xs">
          <button
            type="button"
            onClick={() => switchMode('focus')}
            className={`px-3 py-1 rounded-lg transition ${mode === 'focus' ? 'bg-cyan-600 text-white' : 'text-slate-400'}`}
          >
            {t('focusTimer.focus25')}
          </button>
          <button
            type="button"
            onClick={() => switchMode('break')}
            className={`px-3 py-1 rounded-lg transition ${mode === 'break' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
          >
            {t('focusTimer.break5')}
          </button>
        </div>

        <div className="sr-only" role="status" aria-live="polite">
          {running
            ? `${mode === 'focus' ? t('focusTimer.focus25') : t('focusTimer.break5')} · ${t('workspace.focusRunning')}`
            : t('focusTimer.pause')}
        </div>

        <div className={`font-semibold font-mono tabular-nums text-white tracking-tight ${zenMode ? 'text-7xl sm:text-8xl py-4' : 'text-5xl'}`}>
          {mins}:{secs}
        </div>

        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition"
          >
            {running ? <Pause className="w-4 h-4" strokeWidth={1.6} /> : <Play className="w-4 h-4" strokeWidth={1.6} />}
            <span>{running ? t('focusTimer.pause') : t('focusTimer.start')}</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode(mode)}
            aria-label={t('focusTimer.reset')}
            className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            title={t('focusTimer.reset')}
          >
            <RotateCcw className="w-4 h-4" strokeWidth={1.6} />
          </button>
          {running && !zenMode && (
            <button
              type="button"
              onClick={() => setZenMode(true)}
              className="px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-sky-500/50 text-sky-300 text-xs font-medium transition"
            >
              Zen
            </button>
          )}
        </div>

        {audioSupported && (
          <div className="pt-3 border-t border-slate-800/70 space-y-2.5 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                {ambientPreset === 'off' ? (
                  <VolumeX className="w-3.5 h-3.5" strokeWidth={1.6} />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-sky-400" strokeWidth={1.6} />
                )}
                <span>{t('focusAudio.label')}</span>
              </span>
              <div className="inline-flex rounded-lg bg-slate-950 border border-slate-800 p-0.5 text-[11px]">
                {[
                  { id: 'off', label: t('focusAudio.off') },
                  { id: 'rain', label: t('focusAudio.rain') },
                  { id: 'brown', label: t('focusAudio.brown') },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={ambientPreset === opt.id}
                    onClick={() => handleSelectAmbient(opt.id)}
                    className={`px-2 py-0.5 rounded-md font-medium transition ${
                      ambientPreset === opt.id
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            {ambientPreset !== 'off' && (
              <div className="flex items-center gap-2.5">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={ambientVolume}
                  onChange={handleVolumeChange}
                  aria-label={t('focusAudio.volume')}
                  className="flex-1 h-1.5 accent-sky-500 cursor-pointer"
                />
                <span className="text-[10px] font-mono tabular-nums text-slate-400 w-8 text-right">
                  {Math.round(ambientVolume * 100)}%
                </span>
              </div>
            )}
          </div>
        )}

        {zenMode && (
          <form onSubmit={handleLogFocusNote} className="pt-4 border-t border-slate-800/70 flex gap-2">
            <input
              type="text"
              value={quickNote}
              onChange={(e) => setQuickNote(e.target.value)}
              placeholder={t('ia.zenNotePlaceholder')}
              className="flex-1 px-3 py-2 text-xs bg-slate-900/80 border border-slate-800 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={!quickNote.trim()}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-white transition"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{t('ia.logNoteBtn')}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

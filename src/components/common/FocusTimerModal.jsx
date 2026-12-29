import React, { useState, useEffect, useCallback, useRef } from 'react';
import { X, Play, Pause, RotateCcw, Timer } from 'lucide-react';
import { createItem } from '../../services/storage.js';
import { getLocalTodayStr } from '../../utils/formatters.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from './FeedbackContext.jsx';

const WORK_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

export default function FocusTimerModal({ isOpen, onClose, goalTitle = '', section = 'Work', userEmail }) {
  const { lang } = useLanguage();
  const { toast } = useFeedback();
  const [mode, setMode] = useState('focus'); // 'focus' | 'break'
  const [secondsLeft, setSecondsLeft] = useState(WORK_SECONDS);
  const [running, setRunning] = useState(false);
  const endTimestampRef = useRef(null);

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
        description: lang === 'sv' ? 'Loggad från Fokustimer.' : 'Logged from Focus Timer.',
      });
      toast(
        lang === 'sv' ? 'Fokuspass klart och loggat i kalendern!' : 'Focus session complete and logged to calendar!',
        'success'
      );
    }
    const nextMode = mode === 'focus' ? 'break' : 'focus';
    setMode(nextMode);
    setSecondsLeft(nextMode === 'focus' ? WORK_SECONDS : BREAK_SECONDS);
  }, [mode, goalTitle, section, userEmail, lang, toast]);

  useEffect(() => {
    if (!isOpen) return;
    setRunning(false);
    endTimestampRef.current = null;
    setMode('focus');
    setSecondsLeft(WORK_SECONDS);
  }, [isOpen, goalTitle]);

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
    if (!running || !isOpen) {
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
  }, [running, isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (running && isOpen && secondsLeft === 0) {
      handleSessionComplete();
    }
  }, [running, isOpen, secondsLeft, handleSessionComplete]);

  if (!isOpen) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const switchMode = (nextMode) => {
    setRunning(false);
    endTimestampRef.current = null;
    setMode(nextMode);
    setSecondsLeft(nextMode === 'focus' ? WORK_SECONDS : BREAK_SECONDS);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 text-center space-y-5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-wider">
            <Timer className="w-4 h-4" />
            <span>{lang === 'sv' ? 'Fokustimer' : 'Focus Timer'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close timer"
            className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {goalTitle && <div className="text-xs font-medium text-slate-300 truncate">{goalTitle}</div>}

        <div className="inline-flex bg-slate-950 border border-slate-800 rounded-xl p-1 text-xs">
          <button
            type="button"
            onClick={() => switchMode('focus')}
            className={`px-3 py-1 rounded-lg transition ${mode === 'focus' ? 'bg-cyan-600 text-white' : 'text-slate-400'}`}
          >
            {lang === 'sv' ? 'Fokus 25m' : 'Focus 25m'}
          </button>
          <button
            type="button"
            onClick={() => switchMode('break')}
            className={`px-3 py-1 rounded-lg transition ${mode === 'break' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
          >
            {lang === 'sv' ? 'Paus 5m' : 'Break 5m'}
          </button>
        </div>

        <div className="text-5xl font-bold font-mono text-white tracking-wider">
          {mins}:{secs}
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-lg transition"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{running ? (lang === 'sv' ? 'Pausa' : 'Pause') : (lang === 'sv' ? 'Starta' : 'Start')}</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode(mode)}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            title={lang === 'sv' ? 'Återställ' : 'Reset'}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

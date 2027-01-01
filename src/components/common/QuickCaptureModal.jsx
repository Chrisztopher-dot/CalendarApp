import React, { useState, useEffect, useMemo, useRef } from 'react';
import { X, Zap, CalendarPlus, BookOpen, Smile, CornerDownLeft, Calendar, Clock, Hash, CircleDot } from 'lucide-react';
import { parseQuickCapture } from '../../services/quickCaptureParser.ts';
import { createItem, deleteItem, upsertMoodEntry } from '../../services/storage.js';
import { getDefaultMoodSlot, getSectionLabel } from '../../utils/formatters.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from './FeedbackContext.jsx';
import { useFocusTrap } from './useFocusTrap.js';

export default function QuickCaptureModal({ isOpen, onClose, userData, userEmail }) {
  const { t } = useLanguage();
  const { toast } = useFeedback();
  const [text, setText] = useState('');
  const [overrideKind, setOverrideKind] = useState(null); // null | 'event' | 'note' | 'mood'
  const inputRef = useRef(null);
  const dialogRef = useRef(null);
  useFocusTrap(isOpen, dialogRef);

  useEffect(() => {
    if (!isOpen) return;
    setText('');
    setOverrideKind(null);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const parsed = useMemo(() => parseQuickCapture(text), [text]);
  const activeKind = overrideKind || parsed.kind;

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!text.trim() || !userEmail) return;

    if (activeKind === 'event') {
      const created = createItem(userEmail, 'events', {
        title: parsed.title,
        date: parsed.date,
        startTime: parsed.startTime,
        endTime: parsed.endTime,
        section: parsed.section,
        energy: 'neutral',
        description: t('ia.quickCaptureSavedDesc'),
      });
      toast(t('assistantExtra.eventCreated'), 'info', 6000, {
        label: t('common.undo'),
        onClick: () => deleteItem(userEmail, 'events', created.id),
      });
    } else if (activeKind === 'mood') {
      const slot = getDefaultMoodSlot(userData?.moods || [], parsed.date);
      const score = parsed.moodScore || 4;
      const existing = (userData?.moods || []).find((m) => m.date === parsed.date && m.slot === slot);
      const saved = upsertMoodEntry(
        userEmail,
        {
          date: parsed.date,
          slot,
          score,
          activities: [],
          note: parsed.content === text.trim() && parsed.moodScore ? '' : parsed.content,
        },
        existing?.id || null
      );
      toast(t('assistantExtra.moodLogged', { score }), 'info', 6000, {
        label: t('common.undo'),
        onClick: () => {
          if (existing) upsertMoodEntry(userEmail, existing, saved.id);
          else deleteItem(userEmail, 'moods', saved.id);
        },
      });
    } else {
      const created = createItem(userEmail, 'notes', {
        title: parsed.title.slice(0, 64),
        date: parsed.date,
        section: parsed.section,
        content: parsed.content,
      });
      toast(t('assistantExtra.savedJournal'), 'info', 6000, {
        label: t('common.undo'),
        onClick: () => deleteItem(userEmail, 'notes', created.id),
      });
    }

    onClose();
  };

  const kinds = [
    { id: 'event', label: t('assistantExtra.typeEvent'), icon: CalendarPlus },
    { id: 'note', label: t('assistantExtra.typeJournal'), icon: BookOpen },
    { id: 'mood', label: t('assistantExtra.typeMood'), icon: Smile },
  ];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t('ia.quickCaptureTitle')}
      className="fixed inset-0 z-[95] flex items-start justify-center pt-[14vh] px-4 bg-slate-950/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="loom-glass w-full max-w-lg rounded-xl overflow-hidden animate-fade-in"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <div className="flex items-center gap-2 text-xs font-medium text-sky-400">
            <Zap className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{t('ia.quickCaptureTitle')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('backup.close')}
            className="p-1 text-slate-500 hover:text-white rounded-md"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <input
            ref={inputRef}
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('ia.quickCapturePlaceholder')}
            className="w-full px-3.5 py-2.5 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
          />

          {/* Kind Selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            {kinds.map((k) => {
              const Icon = k.icon;
              const active = activeKind === k.id;
              return (
                <button
                  key={k.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setOverrideKind(k.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                    active
                      ? 'bg-sky-500/12 border-sky-500/35 text-sky-300'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3 h-3" strokeWidth={1.6} />
                  <span>{k.label}</span>
                </button>
              );
            })}
          </div>

          {/* Live Parsed Preview Pills (outline icons, mono dates/times) */}
          {text.trim() && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 pt-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 font-mono tabular-nums text-slate-300">
                <Calendar className="w-3 h-3 text-slate-500" strokeWidth={1.6} />
                {parsed.date}
              </span>
              {activeKind === 'event' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 font-mono tabular-nums text-sky-300">
                  <Clock className="w-3 h-3 text-sky-400" strokeWidth={1.6} />
                  {parsed.startTime}–{parsed.endTime}
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-300">
                <Hash className="w-3 h-3 text-slate-500" strokeWidth={1.6} />
                {getSectionLabel(parsed.section, t)}
              </span>
              {activeKind === 'mood' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 font-mono tabular-nums text-amber-300">
                  <CircleDot className="w-3 h-3 text-amber-400" strokeWidth={1.6} />
                  {parsed.moodScore || 4}/5
                </span>
              )}
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-500 bg-slate-950/40">
          <span>{t('ia.quickCaptureHint')}</span>
          <button
            type="submit"
            disabled={!text.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-semibold transition"
          >
            <span>{t('calendar.save')}</span>
            <CornerDownLeft className="w-3 h-3" />
          </button>
        </div>
      </form>
    </div>
  );
}

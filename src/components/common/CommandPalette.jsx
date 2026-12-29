import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  Sun,
  Calendar,
  BookOpen,
  TrendingUp,
  Target,
  Smile,
  Plus,
  Moon,
  ArrowRight,
  X,
  Timer,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { isSealedCapsule } from '../../utils/formatters.js';

export default function CommandPalette({
  isOpen,
  onClose,
  userData,
  setActiveTab,
  onOpenMoodCheckIn,
  onOpenQuickEvent,
  onOpenQuickGoal,
  onOpenQuickNote,
  onOpenFocusTimer,
  onOpenRitual,
  onOpenWeeklyReview,
  onOpenAssistant,
  onOpenQuickCapture,
}) {
  const { t } = useLanguage();
  const { isLight, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    setQuery('');
    setActiveIndex(0);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(focusTimer);
  }, [isOpen]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [];

    const actions = [
      {
        id: 'act-mood',
        group: t('command.groupActions'),
        label: t('command.logMood'),
        icon: Smile,
        run: () => onOpenMoodCheckIn(),
      },
      {
        id: 'act-event',
        group: t('command.groupActions'),
        label: t('calendar.newEvent'),
        icon: Plus,
        run: () => onOpenQuickEvent(),
      },
      {
        id: 'act-goal',
        group: t('command.groupActions'),
        label: t('goals.newGoal'),
        icon: Target,
        run: () => onOpenQuickGoal(),
      },
      {
        id: 'act-note',
        group: t('command.groupActions'),
        label: t('notes.writeNote'),
        icon: BookOpen,
        run: () => onOpenQuickNote(),
      },
      ...(onOpenFocusTimer
        ? [
            {
              id: 'act-focus',
              group: t('command.groupActions'),
              label: t('command.startFocus'),
              icon: Timer,
              run: () => onOpenFocusTimer(),
            },
          ]
        : []),
      ...(onOpenRitual
        ? [
            {
              id: 'act-morning',
              group: t('command.groupRituals'),
              label: t('ritual.morningTitle'),
              icon: Sun,
              run: () => onOpenRitual('morning'),
            },
            {
              id: 'act-evening',
              group: t('command.groupRituals'),
              label: t('ritual.eveningTitle'),
              icon: Moon,
              run: () => onOpenRitual('evening'),
            },
          ]
        : []),
      ...(onOpenWeeklyReview
        ? [
            {
              id: 'act-weekly-review',
              group: t('command.groupRituals'),
              label: t('weeklyReview.title'),
              icon: Sparkles,
              run: () => onOpenWeeklyReview(),
            },
          ]
        : []),
      ...(onOpenQuickCapture
        ? [
            {
              id: 'act-quick-capture',
              group: t('command.groupActions'),
              label: t('ia.quickCaptureTitle'),
              meta: '⌘J',
              icon: Zap,
              run: () => onOpenQuickCapture(),
            },
          ]
        : []),
      ...(onOpenAssistant
        ? [
            {
              id: 'act-assistant',
              group: t('command.groupActions'),
              label: t('assistant.title'),
              meta: 'G A',
              icon: Sparkles,
              run: () => onOpenAssistant(),
            },
          ]
        : []),
      {
        id: 'act-theme',
        group: t('command.groupActions'),
        label: isLight ? t('nav.darkMode') : t('nav.lightMode'),
        icon: isLight ? Moon : Sun,
        run: () => toggleTheme(),
      },
    ];

    const nav = [
      { id: 'nav-today', label: t('ia.navToday'), tab: 'today', meta: 'G T', icon: Sun },
      { id: 'nav-calendar', label: t('ia.navCalendar'), tab: 'calendar', meta: 'G C', icon: Calendar },
      { id: 'nav-journal', label: t('ia.navJournal'), tab: 'journal', meta: 'G J', icon: BookOpen },
      { id: 'nav-insights', label: t('ia.navInsights'), tab: 'insights', meta: 'G I', icon: TrendingUp },
      { id: 'nav-goals', label: t('ia.navGoals'), tab: 'goals', meta: 'G G', icon: Target },
    ].map((n) => ({
      ...n,
      group: t('command.groupNavigate'),
      run: () => setActiveTab(n.tab),
    }));

    const searchData = [];
    if (q) {
      (userData?.events || []).forEach((ev) => {
        if ((ev.title || '').toLowerCase().includes(q) || (ev.description || '').toLowerCase().includes(q)) {
          searchData.push({
            id: `ev-${ev.id}`,
            group: t('command.groupEvents'),
            label: ev.title,
            meta: ev.date,
            icon: Calendar,
            run: () => setActiveTab('calendar'),
          });
        }
      });
      (userData?.goals || []).forEach((g) => {
        if ((g.title || '').toLowerCase().includes(q)) {
          searchData.push({
            id: `goal-${g.id}`,
            group: t('command.groupGoals'),
            label: g.title,
            meta: `${g.progress ?? 0}%`,
            icon: Target,
            run: () => setActiveTab('goals'),
          });
        }
      });
      (userData?.notes || []).forEach((n) => {
        if (isSealedCapsule(n) || n.archived) return;
        if ((n.title || '').toLowerCase().includes(q) || (n.content || '').toLowerCase().includes(q)) {
          searchData.push({
            id: `note-${n.id}`,
            group: t('command.groupNotes'),
            label: n.title,
            meta: n.date,
            icon: BookOpen,
            run: () => setActiveTab('journal'),
          });
        }
      });
    }

    const filterFn = (item) => !q || item.label.toLowerCase().includes(q) || (item.group || '').toLowerCase().includes(q);
    list.push(...actions.filter(filterFn), ...nav.filter(filterFn), ...searchData.slice(0, 8));
    return list;
  }, [query, userData, t, isLight, toggleTheme, setActiveTab, onOpenMoodCheckIn, onOpenQuickEvent, onOpenQuickGoal, onOpenQuickNote, onOpenFocusTimer, onOpenRitual, onOpenWeeklyReview, onOpenAssistant, onOpenQuickCapture]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].run();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, items, activeIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[95] flex items-start justify-center pt-[12vh] px-4 bg-slate-950/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="loom-glass w-full max-w-lg rounded-xl overflow-hidden animate-fade-in"
      >
        <div className="flex items-center px-4 py-3 border-b border-slate-800 gap-3">
          <Search className="w-4 h-4 text-slate-500 flex-shrink-0" strokeWidth={1.6} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('command.placeholder')}
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none border-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 text-slate-500 hover:text-white rounded-md"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-0.5">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              {t('command.empty')}
            </div>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] transition ${
                    isSelected
                      ? 'bg-sky-500/12 text-sky-300'
                      : 'text-slate-300 hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 flex-shrink-0 opacity-75" strokeWidth={1.6} />
                    <span className="truncate font-medium">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                    {item.meta ? (
                      <kbd className="loom-kbd">{item.meta}</kbd>
                    ) : (
                      <span className="text-[11px] text-slate-500">{item.group}</span>
                    )}
                    {isSelected && <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span className="font-mono">↑↓ {t('command.navHint')} · Enter {t('command.selectHint')}</span>
          <span className="font-mono">Esc {t('command.closeHint')}</span>
        </div>
      </div>
    </div>
  );
}

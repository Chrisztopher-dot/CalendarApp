import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  LayoutDashboard,
  Calendar,
  Smile,
  TrendingUp,
  Target,
  Layers,
  BookOpen,
  Image as ImageIcon,
  Plus,
  Sun,
  Moon,
  ArrowRight,
  X,
  Timer,
  Sparkles,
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
}) {
  const { t, lang } = useLanguage();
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
        group: lang === 'sv' ? 'Snabbåtgärder' : 'Quick Actions',
        label: lang === 'sv' ? 'Logga humör' : 'Log Mood Check-in',
        icon: Smile,
        run: () => onOpenMoodCheckIn(),
      },
      {
        id: 'act-event',
        group: lang === 'sv' ? 'Snabbåtgärder' : 'Quick Actions',
        label: t('calendar.newEvent'),
        icon: Plus,
        run: () => onOpenQuickEvent(),
      },
      {
        id: 'act-goal',
        group: lang === 'sv' ? 'Snabbåtgärder' : 'Quick Actions',
        label: t('goals.newGoal'),
        icon: Target,
        run: () => onOpenQuickGoal(),
      },
      {
        id: 'act-note',
        group: lang === 'sv' ? 'Snabbåtgärder' : 'Quick Actions',
        label: t('notes.writeNote'),
        icon: BookOpen,
        run: () => onOpenQuickNote(),
      },
      ...(onOpenFocusTimer
        ? [
            {
              id: 'act-focus',
              group: lang === 'sv' ? 'Snabbåtgärder' : 'Quick Actions',
              label: lang === 'sv' ? 'Starta Fokustimer (Pomodoro 25m)' : 'Start Focus Timer (Pomodoro 25m)',
              icon: Timer,
              run: () => onOpenFocusTimer(),
            },
          ]
        : []),
      ...(onOpenRitual
        ? [
            {
              id: 'act-morning',
              group: lang === 'sv' ? 'Ritualer' : 'Rituals',
              label: t('ritual.morningTitle'),
              icon: Sun,
              run: () => onOpenRitual('morning'),
            },
            {
              id: 'act-evening',
              group: lang === 'sv' ? 'Ritualer' : 'Rituals',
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
              group: lang === 'sv' ? 'Ritualer' : 'Rituals',
              label: t('weeklyReview.title'),
              icon: Sparkles,
              run: () => onOpenWeeklyReview(),
            },
          ]
        : []),
      ...(onOpenAssistant
        ? [
            {
              id: 'act-assistant',
              group: lang === 'sv' ? 'Snabbåtgärder' : 'Quick Actions',
              label: t('assistant.title'),
              icon: Sparkles,
              run: () => onOpenAssistant(),
            },
          ]
        : []),
      {
        id: 'act-theme',
        group: lang === 'sv' ? 'Snabbåtgärder' : 'Quick Actions',
        label: isLight ? t('nav.darkMode') : t('nav.lightMode'),
        icon: isLight ? Moon : Sun,
        run: () => toggleTheme(),
      },
    ];

    const nav = [
      { id: 'nav-dashboard', label: t('nav.dashboard'), tab: 'dashboard', icon: LayoutDashboard },
      { id: 'nav-calendar', label: t('nav.calendar'), tab: 'calendar', icon: Calendar },
      { id: 'nav-mood', label: t('nav.mood'), tab: 'mood', icon: Smile },
      { id: 'nav-stats', label: t('nav.stats'), tab: 'stats', icon: TrendingUp },
      { id: 'nav-goals', label: t('nav.goals'), tab: 'goals', icon: Target },
      { id: 'nav-sections', label: t('nav.sections'), tab: 'sections', icon: Layers },
      { id: 'nav-notes', label: t('nav.notes'), tab: 'notes', icon: BookOpen },
      { id: 'nav-media', label: t('nav.media'), tab: 'media', icon: ImageIcon },
    ].map((n) => ({
      ...n,
      group: lang === 'sv' ? 'Navigera' : 'Navigate',
      run: () => setActiveTab(n.tab),
    }));

    const searchData = [];
    if (q) {
      (userData?.events || []).forEach((ev) => {
        if ((ev.title || '').toLowerCase().includes(q) || (ev.description || '').toLowerCase().includes(q)) {
          searchData.push({
            id: `ev-${ev.id}`,
            group: lang === 'sv' ? 'Händelser' : 'Events',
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
            group: lang === 'sv' ? 'Mål' : 'Goals',
            label: g.title,
            meta: `${g.progress ?? 0}%`,
            icon: Target,
            run: () => setActiveTab('goals'),
          });
        }
      });
      (userData?.notes || []).forEach((n) => {
        if (isSealedCapsule(n)) return;
        if ((n.title || '').toLowerCase().includes(q) || (n.content || '').toLowerCase().includes(q)) {
          searchData.push({
            id: `note-${n.id}`,
            group: lang === 'sv' ? 'Anteckningar' : 'Notes',
            label: n.title,
            meta: n.date,
            icon: BookOpen,
            run: () => setActiveTab('notes'),
          });
        }
      });
    }

    const filterFn = (item) => !q || item.label.toLowerCase().includes(q) || (item.group || '').toLowerCase().includes(q);
    list.push(...actions.filter(filterFn), ...nav.filter(filterFn), ...searchData.slice(0, 8));
    return list;
  }, [query, userData, t, lang, isLight, toggleTheme, setActiveTab, onOpenMoodCheckIn, onOpenQuickEvent, onOpenQuickGoal, onOpenQuickNote, onOpenFocusTimer, onOpenRitual, onOpenWeeklyReview, onOpenAssistant]);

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
        className="loom-glass w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden animate-fade-in"
      >
        <div className="flex items-center px-4 py-3 border-b border-slate-800 gap-3">
          <Search className="w-4 h-4 text-slate-400 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'sv' ? 'Sök eller kör en åtgärd...' : 'Search or run a command...'}
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none border-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 text-slate-500 hover:text-white rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              {lang === 'sv' ? 'Inga träffar.' : 'No matching commands or items.'}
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
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition ${
                    isSelected
                      ? 'bg-cyan-500/15 text-cyan-300'
                      : 'text-slate-300 hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 flex-shrink-0 opacity-80" />
                    <span className="truncate font-medium">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                    <span className="text-[10px] text-slate-500">{item.meta || item.group}</span>
                    {isSelected && <ArrowRight className="w-3.5 h-3.5" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-500">
          <span>↑↓ {lang === 'sv' ? 'navigera' : 'navigate'} · Enter {lang === 'sv' ? 'välj' : 'select'}</span>
          <span>Esc {lang === 'sv' ? 'stäng' : 'close'}</span>
        </div>
      </div>
    </div>
  );
}

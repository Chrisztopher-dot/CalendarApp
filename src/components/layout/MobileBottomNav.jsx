import React from 'react';
import {
  LayoutDashboard,
  Calendar as CalendarIcon,
  Smile,
  Target,
  Plus,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';

/**
 * Fixed bottom tab bar on mobile (< md) for a modern native-app navigation experience.
 * Keeps the 4 primary daily destinations + a center quick mood check-in button within thumb reach.
 */
export default function MobileBottomNav({ activeTab, setActiveTab, onQuickMood }) {
  const { t, lang } = useLanguage();

  const leftItems = [
    { id: 'dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
    { id: 'calendar', label: t('nav.calendar'), icon: CalendarIcon },
  ];

  const rightItems = [
    { id: 'mood', label: t('nav.mood'), icon: Smile },
    { id: 'goals', label: t('nav.goals'), icon: Target },
  ];

  const renderItem = (item) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => setActiveTab(item.id)}
        aria-current={isActive ? 'page' : undefined}
        className={`flex flex-col items-center justify-center flex-1 py-1.5 px-1 rounded-xl transition-all active:scale-95 ${
          isActive
            ? 'text-cyan-400'
            : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        <div
          className={`p-1 rounded-lg transition-colors ${
            isActive ? 'bg-cyan-500/15' : 'bg-transparent'
          }`}
        >
          <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
        </div>
        <span className="text-[10px] font-medium leading-tight mt-0.5 truncate max-w-[68px]">
          {item.label}
        </span>
      </button>
    );
  };

  return (
    <nav
      aria-label={lang === 'sv' ? 'Snabbnavigering' : 'Quick navigation'}
      className="mobile-bottom-nav md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-800/90 bg-slate-900/92 backdrop-blur-xl px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-end justify-around max-w-md mx-auto">
        {leftItems.map(renderItem)}

        {/* Center Quick Check-in FAB */}
        <div className="flex flex-col items-center justify-center px-1.5 -mt-5">
          <button
            type="button"
            onClick={onQuickMood}
            aria-label={lang === 'sv' ? 'Snabb check-in' : 'Quick check-in'}
            title={t('app.quickMoodBtn')}
            className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/30 ring-4 ring-slate-950/90 flex items-center justify-center active:scale-95 transition-transform"
          >
            <Plus className="w-6 h-6" strokeWidth={2.5} />
          </button>
        </div>

        {rightItems.map(renderItem)}
      </div>
    </nav>
  );
}

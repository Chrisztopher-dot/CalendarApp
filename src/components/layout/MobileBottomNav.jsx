import React from 'react';
import {
  Sun,
  Calendar as CalendarIcon,
  BookOpen,
  TrendingUp,
  Target,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';

/**
 * Fixed 5-module bottom tab bar on mobile (< md):
 * Today · Calendar · Journal · Insights · Goals
 */
export default function MobileBottomNav({ activeTab, setActiveTab }) {
  const { t } = useLanguage();

  const items = [
    { id: 'today', label: t('ia.navToday'), icon: Sun, activeText: 'text-amber-400', activeBg: 'bg-amber-500/15' },
    { id: 'calendar', label: t('ia.navCalendar'), icon: CalendarIcon, activeText: 'text-sky-400', activeBg: 'bg-sky-500/15' },
    { id: 'journal', label: t('ia.navJournal'), icon: BookOpen, activeText: 'text-purple-400', activeBg: 'bg-purple-500/15' },
    { id: 'insights', label: t('ia.navInsights'), icon: TrendingUp, activeText: 'text-emerald-400', activeBg: 'bg-emerald-500/15' },
    { id: 'goals', label: t('ia.navGoals'), icon: Target, activeText: 'text-rose-400', activeBg: 'bg-rose-500/15' },
  ];

  return (
    <nav
      aria-label={t('mobileNav.label')}
      className="mobile-bottom-nav loom-glass lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-800/90 px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-center justify-around max-w-md mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center flex-1 py-1.5 px-1 rounded-xl transition-colors ${
                isActive ? item.activeText : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              <div className={`p-1.5 rounded-lg transition-colors ${isActive ? item.activeBg : 'bg-transparent'}`}>
                <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2 : 1.6} />
              </div>
              <span className="text-[10px] font-medium leading-tight mt-0.5 truncate max-w-[66px]">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

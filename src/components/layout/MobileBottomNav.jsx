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
    { id: 'today', label: t('ia.navToday'), icon: Sun },
    { id: 'calendar', label: t('ia.navCalendar'), icon: CalendarIcon },
    { id: 'journal', label: t('ia.navJournal'), icon: BookOpen },
    { id: 'insights', label: t('ia.navInsights'), icon: TrendingUp },
    { id: 'goals', label: t('ia.navGoals'), icon: Target },
  ];

  return (
    <nav
      aria-label={t('mobileNav.label')}
      className="mobile-bottom-nav loom-glass md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-800/90 px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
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
              className={`flex flex-col items-center justify-center flex-1 py-1.5 px-1 rounded-xl transition-all active:scale-95 ${
                isActive ? 'text-sky-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className={`p-1 rounded-lg transition-colors ${isActive ? 'bg-sky-500/15' : 'bg-transparent'}`}>
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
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

import React, { useState, useEffect } from 'react';
import { TrendingUp, Smile, Printer } from 'lucide-react';
import StatisticsView from '../stats/StatisticsView.jsx';
import MoodTracker from '../mood/MoodTracker.jsx';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useWorkspace } from '../../contexts/WorkspaceContext.jsx';
import { getLocalTodayStr } from '../../utils/formatters.js';

export default function InsightsHubView({
  moods = [],
  events = [],
  goals = [],
  notes = [],
  media = [],
  habits = [],
  settings = {},
  userEmail,
  onOpenWeeklyReview,
  initialSubTab = 'analytics',
}) {
  const { t } = useLanguage();
  const { openDayInspector } = useWorkspace();
  const [subTab, setSubTab] = useState(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const tabs = [
    { id: 'analytics', label: t('ia.tabAnalytics'), icon: TrendingUp },
    { id: 'moodLog', label: t('ia.tabMoodLog'), icon: Smile },
  ];

  return (
    <div className="space-y-5">
      {/* Paper-only report header for Print / Save as PDF */}
      <div className="hidden print:block pb-4 mb-4 border-b border-slate-300">
        <h2 className="text-xl font-semibold text-slate-900">{t('insights.printHeading')}</h2>
        <p className="text-xs font-mono text-slate-600 mt-0.5">{getLocalTodayStr()}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 loom-no-print">
        <div className="inline-flex flex-wrap gap-0.5 bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-xs">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition ${
                  active
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-300 hover:text-white transition"
        >
          <Printer className="w-3.5 h-3.5" strokeWidth={1.6} />
          <span>{t('insights.printPdf')}</span>
        </button>
      </div>

      {subTab === 'analytics' && (
        <StatisticsView
          moods={moods}
          events={events}
          goals={goals}
          notes={notes}
          media={media}
          habits={habits}
          settings={settings}
          onOpenWeeklyReview={onOpenWeeklyReview}
          onInspectDay={openDayInspector}
        />
      )}
      {subTab === 'moodLog' && <MoodTracker moods={moods} userEmail={userEmail} />}
    </div>
  );
}

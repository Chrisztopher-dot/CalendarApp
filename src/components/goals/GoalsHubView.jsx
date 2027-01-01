import React, { useState, useEffect } from 'react';
import { Target, Layers } from 'lucide-react';
import GoalsView from './GoalsView.jsx';
import LifeSectionsView from '../sections/LifeSectionsView.jsx';
import { useLanguage } from '../../i18n/LanguageContext.jsx';

export default function GoalsHubView({
  goals = [],
  events = [],
  notes = [],
  media = [],
  userEmail,
  onStartPomodoro = null,
  initialSubTab = 'goals',
}) {
  const { t } = useLanguage();
  const [subTab, setSubTab] = useState(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const tabs = [
    { id: 'goals', label: t('ia.tabGoals'), icon: Target },
    { id: 'areas', label: t('ia.tabAreas'), icon: Layers },
  ];

  return (
    <div className="space-y-5">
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

      {subTab === 'goals' && (
        <GoalsView
          goals={goals}
          userEmail={userEmail}
          onStartPomodoro={onStartPomodoro}
        />
      )}
      {subTab === 'areas' && (
        <LifeSectionsView
          events={events}
          goals={goals}
          notes={notes}
          media={media}
          userEmail={userEmail}
        />
      )}
    </div>
  );
}

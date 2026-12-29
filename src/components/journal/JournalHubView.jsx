import React, { useState, useEffect } from 'react';
import { BookOpen, History, Image as ImageIcon } from 'lucide-react';
import NotesView from '../notes/NotesView.jsx';
import OnThisDayCard from '../dashboard/OnThisDayCard.jsx';
import MediaGallery from '../media/MediaGallery.jsx';
import { useLanguage } from '../../i18n/LanguageContext.jsx';

export default function JournalHubView({
  notes = [],
  moods = [],
  media = [],
  userEmail,
  initialSubTab = 'notes',
}) {
  const { t } = useLanguage();
  const [subTab, setSubTab] = useState(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const tabs = [
    { id: 'notes', label: t('ia.tabNotes'), icon: BookOpen },
    { id: 'capsules', label: t('ia.tabCapsules'), icon: History },
    { id: 'media', label: t('ia.tabMedia'), icon: ImageIcon },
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

      {subTab === 'notes' && <NotesView notes={notes} userEmail={userEmail} />}
      {subTab === 'capsules' && (
        <OnThisDayCard moods={moods} notes={notes} media={media} userEmail={userEmail} />
      )}
      {subTab === 'media' && <MediaGallery media={media} userEmail={userEmail} />}
    </div>
  );
}

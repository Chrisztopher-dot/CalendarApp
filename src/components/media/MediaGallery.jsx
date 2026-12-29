import React, { useState } from 'react';
import { Image as ImageIcon, Plus, Eye } from 'lucide-react';
import MediaUploadModal from './MediaUploadModal';
import MediaViewerModal from './MediaViewerModal';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { getSectionLabel } from '../../utils/formatters.js';

export default function MediaGallery({ media = [], userEmail }) {
  const { t } = useLanguage();
  const [selectedSection, setSelectedSection] = useState('all');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [activeViewerItem, setActiveViewerItem] = useState(null);

  const sections = [
    { id: 'all', label: t('media.allMedia') },
    { id: 'Work', label: t('sections.work') },
    { id: 'Health', label: t('sections.health') },
    { id: 'Activities', label: t('sections.activities') },
    { id: 'Hobbies', label: t('sections.hobbies') },
    { id: 'Production', label: t('sections.production') },
  ];

  const filteredMedia = media
    .filter(m => selectedSection === 'all' || m.section === selectedSection)
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  return (
    <>
      <div className="space-y-6">
        {/* Header & Controls */}
        <div className="pb-5 border-b border-slate-800 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-slate-400 text-[11px] font-medium uppercase tracking-wider mb-1">
              <ImageIcon className="w-3.5 h-3.5 text-sky-400" strokeWidth={1.6} />
              <span>{t('media.title')}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
              {t('media.subtitle')}
            </h2>
            <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">
              {filteredMedia.length} {t('media.savedCount')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium rounded-lg transition self-start md:self-auto"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            <span>{t('media.uploadBtn')}</span>
          </button>
        </div>

        {/* Section Filter */}
        <div className="inline-flex flex-wrap gap-0.5 bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-xs">
          {sections.map(s => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedSection(s.id)}
              className={`px-3 py-1.5 rounded-md whitespace-nowrap transition ${
                selectedSection === s.id
                  ? 'bg-slate-800 text-white font-medium'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Media Grid */}
        {filteredMedia.length === 0 ? (
          <div className="py-12 px-4 text-center rounded-xl border border-dashed border-slate-800 space-y-3">
            <ImageIcon className="w-5 h-5 text-slate-600 mx-auto" strokeWidth={1.4} />
            <p className="text-xs text-slate-500">{t('media.noMedia')}</p>
            <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 hover:bg-slate-800/60 text-xs font-medium text-slate-300 transition"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>{t('media.uploadBtn')}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredMedia.map((item) => (
              <div
                key={item.id}
                onClick={() => setActiveViewerItem(item)}
                className="group relative rounded-xl overflow-hidden bg-slate-900 border border-slate-800 hover:border-slate-700 transition cursor-pointer"
              >
                <div className="aspect-square bg-slate-950 flex items-center justify-center overflow-hidden">
                  <img
                    src={item.thumbnailUrl || item.dataUrl}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                </div>

                {/* Hover overlay with eye icon */}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-3">
                  <div className="flex justify-end">
                    <span className="p-1.5 rounded-lg bg-slate-900/80 text-white backdrop-blur-sm">
                      <Eye className="w-4 h-4" />
                    </span>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white truncate">{item.title}</div>
                    <div className="flex items-center justify-between gap-1 text-[10px] text-slate-300 mt-1">
                      <span className="flex-shrink-0">{item.date}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 font-medium truncate">
                        {getSectionLabel(item.section, t)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="p-2.5 bg-slate-900">
                  <div className="text-xs font-semibold text-white truncate">{item.title}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 flex items-center justify-between gap-1">
                    <span className="flex-shrink-0">{item.date}</span>
                    <span className="truncate">{getSectionLabel(item.section, t)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modals rendered outside space-y-6 container */}
      <MediaUploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        userEmail={userEmail}
      />

      <MediaViewerModal
        mediaItem={activeViewerItem}
        onClose={() => setActiveViewerItem(null)}
        userEmail={userEmail}
      />
    </>
  );
}

import React, { useState } from 'react';
import { BookOpen, Plus, Search, Calendar, FileText } from 'lucide-react';
import NoteModal from './NoteModal';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { getSectionLabel, isSealedCapsule } from '../../utils/formatters.js';
import MarkdownContent from '../common/MarkdownContent.jsx';

const SECTION_BADGES = {
  Work: 'bg-slate-800/70 text-slate-300 border-slate-700/70',
  Health: 'bg-emerald-950/60 text-emerald-300 border-emerald-800/50',
  Activities: 'bg-amber-950/50 text-amber-300 border-amber-800/50',
  Hobbies: 'bg-slate-800/70 text-slate-300 border-slate-700/70',
  Production: 'bg-slate-800/70 text-slate-300 border-slate-700/70',
};

export default function NotesView({ notes = [], userEmail }) {
  const { t } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSection, setSelectedSection] = useState('all');
  const [showArchived, setShowArchived] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState(null);

  const sections = [
    { id: 'all', label: t('notes.allSections') },
    { id: 'Work', label: t('sections.work') },
    { id: 'Health', label: t('sections.health') },
    { id: 'Activities', label: t('sections.activities') },
    { id: 'Hobbies', label: t('sections.hobbies') },
    { id: 'Production', label: t('sections.production') },
  ];

  const filteredNotes = notes
    .filter(n => {
      if (isSealedCapsule(n)) return false;
      if (!showArchived && n.archived) return false;
      if (showArchived && !n.archived) return false;
      const sectionMatch = selectedSection === 'all' || n.section === selectedSection;
      const q = searchTerm.trim().toLowerCase();
      const searchMatch =
        !q ||
        (n.title || '').toLowerCase().includes(q) ||
        (n.content || '').toLowerCase().includes(q);
      return sectionMatch && searchMatch;
    })
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  return (
    <>
      <div className="space-y-6">
        {/* Header & Controls */}
        <div className="pb-5 border-b border-slate-800 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-slate-400 text-[11px] font-medium uppercase tracking-wider mb-1">
              <BookOpen className="w-3.5 h-3.5 text-sky-400" strokeWidth={1.6} />
              <span>{t('notes.title')}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
              {t('notes.subtitle')}
            </h2>
            <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">
              {filteredNotes.length} {t('notes.savedCount')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingNote(null);
              setIsModalOpen(true);
            }}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium rounded-lg transition self-start md:self-auto"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            <span>{t('notes.writeNote')}</span>
          </button>
        </div>

        {/* Search & Section Filter */}
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" strokeWidth={1.6} />
            <input
              type="text"
              placeholder={t('notes.searchPlaceholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-900 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="inline-flex flex-wrap gap-0.5 bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-xs self-start">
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
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className={`px-3 py-1.5 rounded-md whitespace-nowrap transition ${
                showArchived
                  ? 'bg-amber-950/60 text-amber-300 font-medium'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t('ia.archivedTab')}
            </button>
          </div>
        </div>

        {/* Notes Grid */}
        {filteredNotes.length === 0 ? (
          <div className="py-12 px-4 text-center rounded-xl border border-dashed border-slate-800 space-y-3">
            <BookOpen className="w-5 h-5 text-slate-600 mx-auto" strokeWidth={1.4} />
            <p className="text-xs text-slate-500">{t('notes.noNotesFound')}</p>
            <button
              type="button"
              onClick={() => {
                setEditingNote(null);
                setIsModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 hover:bg-slate-800/60 text-xs font-medium text-slate-300 transition"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>{t('notes.writeNote')}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredNotes.map((note) => (
              <div
                key={note.id}
                onClick={() => {
                  setEditingNote(note);
                  setIsModalOpen(true);
                }}
                className="p-5 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl transition cursor-pointer flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-md border ${SECTION_BADGES[note.section] || 'bg-slate-800 text-slate-300 border-slate-700'}`}>
                      {getSectionLabel(note.section, t)}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 flex items-center space-x-1">
                      <Calendar className="w-3 h-3" strokeWidth={1.5} />
                      <span>{note.date}</span>
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-white group-hover:text-sky-300 transition mt-2">
                    {note.title}
                  </h3>

                  <div className="relative mt-2 max-h-28 overflow-hidden">
                    <MarkdownContent
                      content={note.content}
                      className="text-xs text-slate-400 leading-relaxed font-sans"
                    />
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 text-[10px] text-slate-500 flex items-center justify-between">
                  <span>{t('notes.clickToEdit')}</span>
                  <FileText className="w-3.5 h-3.5 opacity-60" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Note Modal */}
      <NoteModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        existingNote={editingNote}
        userEmail={userEmail}
      />
    </>
  );
}

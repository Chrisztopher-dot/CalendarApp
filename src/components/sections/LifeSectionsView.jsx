import React, { useState } from 'react';
import { 
  Briefcase, 
  HeartPulse, 
  Users, 
  Palette, 
  Hammer, 
  Calendar, 
  Target, 
  BookOpen, 
  Image as ImageIcon,
  Clock,
  CheckCircle2,
  Circle,
  Plus,
  Repeat
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { getPeriodLabel, isSealedCapsule, stripMarkdown } from '../../utils/formatters.js';
import { updateItem } from '../../services/storage.js';
import EventModal from '../calendar/EventModal';
import GoalModal from '../goals/GoalModal';
import NoteModal from '../notes/NoteModal';
import MediaUploadModal from '../media/MediaUploadModal';
import MediaViewerModal from '../media/MediaViewerModal';

const SECTIONS_BASE = [
  { 
    id: 'Work', 
    key: 'work',
    icon: Briefcase, 
    gradient: 'from-blue-600 to-indigo-600',
    border: 'border-blue-500/40',
    text: 'text-blue-400'
  },
  { 
    id: 'Health', 
    key: 'health',
    icon: HeartPulse, 
    gradient: 'from-emerald-600 to-teal-600',
    border: 'border-emerald-500/40',
    text: 'text-emerald-400'
  },
  { 
    id: 'Activities', 
    key: 'activities',
    icon: Users, 
    gradient: 'from-amber-600 to-orange-600',
    border: 'border-amber-500/40',
    text: 'text-amber-400'
  },
  { 
    id: 'Hobbies', 
    key: 'hobbies',
    icon: Palette, 
    gradient: 'from-purple-600 to-violet-600',
    border: 'border-purple-500/40',
    text: 'text-purple-400'
  },
  { 
    id: 'Production', 
    key: 'production',
    icon: Hammer, 
    gradient: 'from-pink-600 to-rose-600',
    border: 'border-pink-500/40',
    text: 'text-pink-400'
  },
];

export default function LifeSectionsView({ 
  events = [], 
  goals = [], 
  notes = [], 
  media = [],
  userEmail
}) {
  const { t } = useLanguage();
  const [selectedSectionId, setSelectedSectionId] = useState('Work');

  // Inline modal states for actionable Life Domains hub
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [viewingMedia, setViewingMedia] = useState(null);

  const handleToggleGoal = (goal, e) => {
    e.stopPropagation();
    const nextCompleted = !goal.completed;
    updateItem(userEmail, 'goals', goal.id, {
      completed: nextCompleted,
      progress: nextCompleted ? 100 : goal.progress === 100 ? 50 : goal.progress,
    });
  };

  const sectionsConfig = SECTIONS_BASE.map(s => ({
    ...s,
    title: t(`sections.${s.key}`),
    desc: t(`sections.${s.key}Desc`)
  }));

  const activeSection = sectionsConfig.find(s => s.id === selectedSectionId) || sectionsConfig[0];
  const Icon = activeSection.icon;

  const matchSection = (itemSec, targetId) =>
    (itemSec === 'Socialize' ? 'Activities' : itemSec) === targetId;

  const sectionEvents = events
    .filter(e => matchSection(e.section, activeSection.id))
    .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.startTime || '').localeCompare(b.startTime || ''));
  const sectionGoals = goals.filter(g => matchSection(g.section, activeSection.id));
  const visibleNotes = notes.filter(n => !isSealedCapsule(n) && !n.archived);
  const sectionNotes = visibleNotes.filter(n => matchSection(n.section, activeSection.id));
  const sectionMedia = media.filter(m => matchSection(m.section, activeSection.id));

  return (
    <div className="space-y-6">
      {/* 5 Section Switcher Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        {sectionsConfig.map((sec) => {
          const SecIcon = sec.icon;
          const isSelected = selectedSectionId === sec.id;
          const count =
            events.filter(e => matchSection(e.section, sec.id)).length +
            goals.filter(g => matchSection(g.section, sec.id)).length +
            notes.filter(n => !isSealedCapsule(n) && !n.archived && matchSection(n.section, sec.id)).length +
            media.filter(m => matchSection(m.section, sec.id)).length;

          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setSelectedSectionId(sec.id)}
              className={`p-4 rounded-2xl border text-left transition-all ${
                isSelected
                  ? `bg-slate-900 ${sec.border} ring-2 ring-cyan-400/50 shadow-xl`
                  : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`w-9 h-9 rounded-xl bg-gradient-to-tr ${sec.gradient} flex items-center justify-center shadow`}>
                  <SecIcon className="w-4 h-4 text-white" />
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-950 text-slate-400">
                  {count}
                </span>
              </div>
              <div className="font-bold text-xs text-white leading-tight">{sec.title}</div>
              <div className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">{sec.desc}</div>
            </button>
          );
        })}
      </div>

      {/* Selected Section Detail Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="flex items-center space-x-3 mb-2">
          <div className={`w-10 h-10 rounded-xl bg-gradient-to-tr ${activeSection.gradient} flex items-center justify-center shadow-lg`}>
            <Icon className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">{activeSection.title}</h2>
            <p className="text-xs text-slate-400">{activeSection.desc}</p>
          </div>
        </div>
      </div>

      {/* 4 Quadrants for this section: Goals, Events, Notes, Media */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 1. Goals in Section */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <Target className="w-4 h-4 text-emerald-400" />
              <span>{t('sections.goalsSection')} ({sectionGoals.length})</span>
            </h3>
            <button
              type="button"
              onClick={() => {
                setEditingGoal(null);
                setGoalModalOpen(true);
              }}
              aria-label={t('goals.newGoal')}
              title={t('goals.newGoal')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-slate-800 transition"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {sectionGoals.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">{t('sections.emptyGoals')}</p>
          ) : (
            <div className="space-y-2.5">
              {sectionGoals.map(g => (
                <div
                  key={g.id}
                  onClick={() => {
                    setEditingGoal(g);
                    setGoalModalOpen(true);
                  }}
                  className="p-3 bg-slate-950/60 border border-slate-800 hover:border-slate-700 rounded-xl flex items-center justify-between cursor-pointer transition"
                >
                  <div className="flex items-start space-x-2.5 flex-1 pr-3 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => handleToggleGoal(g, e)}
                      aria-label={g.completed ? t('goals.completedBadge') : t('goals.markComplete')}
                      className="mt-0.5 flex-shrink-0 text-slate-500 hover:text-emerald-400 transition"
                    >
                      {g.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Circle className="w-4 h-4" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="text-xs font-bold flex flex-wrap items-center gap-2 text-white">
                        <span className={`truncate ${g.completed ? 'line-through text-slate-500' : ''}`}>{g.title}</span>
                        <span className="text-[10px] uppercase text-slate-500 bg-slate-900 px-1.5 py-0.5 rounded">
                          {getPeriodLabel(g.period, t)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">{t('goals.progress')}: {g.progress}%</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 2. Calendar Events in Section */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-cyan-400" />
              <span>{t('sections.eventsSection')} ({sectionEvents.length})</span>
            </h3>
            <button
              type="button"
              onClick={() => {
                setEditingEvent(null);
                setEventModalOpen(true);
              }}
              aria-label={t('calendar.newEvent')}
              title={t('calendar.newEvent')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-400 hover:bg-slate-800 transition"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {sectionEvents.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">{t('sections.emptyEvents')}</p>
          ) : (
            <div className="space-y-2.5">
              {sectionEvents.map(e => (
                <div
                  key={e.id}
                  onClick={() => {
                    setEditingEvent(e);
                    setEventModalOpen(true);
                  }}
                  className="p-3 bg-slate-950/60 border border-slate-800 hover:border-slate-700 rounded-xl cursor-pointer transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5 truncate">
                      {e.recurrence && e.recurrence !== 'none' && (
                        <Repeat className="w-3 h-3 text-cyan-400 flex-shrink-0" />
                      )}
                      <span className="truncate">{e.title}</span>
                    </span>
                    <span className="text-[10px] text-slate-400 flex-shrink-0">{e.date}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 flex items-center space-x-1">
                    <Clock className="w-3 h-3" />
                    <span>{e.startTime} - {e.endTime}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Notes & Journals in Section */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <BookOpen className="w-4 h-4 text-purple-400" />
              <span>{t('sections.notesSection')} ({sectionNotes.length})</span>
            </h3>
            <button
              type="button"
              onClick={() => {
                setEditingNote(null);
                setNoteModalOpen(true);
              }}
              aria-label={t('notes.writeNote')}
              title={t('notes.writeNote')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-purple-400 hover:bg-slate-800 transition"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {sectionNotes.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">{t('sections.emptyNotes')}</p>
          ) : (
            <div className="space-y-2.5">
              {sectionNotes.map(n => (
                <div
                  key={n.id}
                  onClick={() => {
                    setEditingNote(n);
                    setNoteModalOpen(true);
                  }}
                  className="p-3 bg-slate-950/60 border border-slate-800 hover:border-slate-700 rounded-xl cursor-pointer transition"
                >
                  <div className="text-xs font-bold text-white">{n.title}</div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{stripMarkdown(n.content)}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 4. Media & Photos in Section */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <ImageIcon className="w-4 h-4 text-pink-400" />
              <span>{t('sections.mediaSection')} ({sectionMedia.length})</span>
            </h3>
            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              aria-label={t('media.uploadBtn')}
              title={t('media.uploadBtn')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-pink-400 hover:bg-slate-800 transition"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {sectionMedia.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">{t('sections.emptyMedia')}</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {sectionMedia.map(m => (
                <div
                  key={m.id}
                  onClick={() => setViewingMedia(m)}
                  className="rounded-xl overflow-hidden border border-slate-800 hover:border-slate-700 cursor-pointer transition"
                >
                  <img src={m.thumbnailUrl || m.dataUrl} alt={m.title} className="w-full h-28 object-cover" />
                  <div className="p-2 text-xs font-medium text-white truncate bg-slate-950">
                    {m.title}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Inline Modals pre-scoped to the active Life Domain */}
      <GoalModal
        isOpen={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        existingGoal={editingGoal}
        defaultSection={activeSection.id}
        userEmail={userEmail}
      />
      <EventModal
        isOpen={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        existingEvent={editingEvent}
        defaultSection={activeSection.id}
        userEmail={userEmail}
      />
      <NoteModal
        isOpen={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        existingNote={editingNote}
        defaultSection={activeSection.id}
        userEmail={userEmail}
      />
      <MediaUploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        defaultSection={activeSection.id}
        userEmail={userEmail}
      />
      <MediaViewerModal
        mediaItem={viewingMedia}
        onClose={() => setViewingMedia(null)}
        userEmail={userEmail}
      />
    </div>
  );
}

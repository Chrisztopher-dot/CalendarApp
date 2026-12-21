import React, { useState, useEffect } from 'react';
import { X, Trash2 } from 'lucide-react';
import { createItem, updateItem, deleteItem } from '../../services/storage';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import { LIFE_SECTIONS, getLocalTodayStr, getSectionLabel } from '../../utils/formatters.js';

export const SECTIONS = LIFE_SECTIONS;

export default function EventModal({ isOpen, onClose, selectedDate, existingEvent, userEmail }) {
  const { t } = useLanguage();
  const { confirm } = useFeedback();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(selectedDate || getLocalTodayStr());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [section, setSection] = useState('Work');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    if (existingEvent) {
      setTitle(existingEvent.title || '');
      setDate(existingEvent.date || selectedDate || getLocalTodayStr());
      setStartTime(existingEvent.startTime || '09:00');
      setEndTime(existingEvent.endTime || '10:00');
      setSection(existingEvent.section === 'Socialize' ? 'Activities' : (existingEvent.section || 'Work'));
      setDescription(existingEvent.description || '');
    } else {
      setTitle('');
      setDate(selectedDate || getLocalTodayStr());
      setStartTime('09:00');
      setEndTime('10:00');
      setSection('Work');
      setDescription('');
    }
  }, [existingEvent, selectedDate, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (startTime && endTime && endTime < startTime) {
      setError(t('calendar.timeOrderError'));
      return;
    }

    const eventPayload = {
      title: title.trim(),
      date,
      startTime,
      endTime,
      section,
      description: description.trim()
    };

    if (existingEvent?.id) {
      updateItem(userEmail, 'events', existingEvent.id, eventPayload);
    } else {
      createItem(userEmail, 'events', eventPayload);
    }

    onClose();
  };

  const handleDelete = async () => {
    if (!existingEvent?.id) return;
    const confirmed = await confirm({
      message: t('calendar.deleteConfirm'),
      confirmLabel: t('calendar.delete')
    });
    if (confirmed) {
      deleteItem(userEmail, 'events', existingEvent.id);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4 py-8">
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 relative"
        >
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
            <h3 className="text-lg font-semibold text-white">
              {existingEvent ? t('calendar.editEvent') : t('calendar.modalNew')}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('calendar.cancel')}
              className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {error && (
            <div className="mb-4 p-2.5 bg-red-950/60 border border-red-800 text-xs text-red-300 rounded-lg">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {t('calendar.titleLabel')}
              </label>
              <input
                type="text"
                required
                placeholder={t('calendar.titlePlaceholder')}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('calendar.date')}
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('calendar.timeStart')}
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => {
                    setStartTime(e.target.value);
                    setError('');
                  }}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('calendar.timeEnd')}
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => {
                    setEndTime(e.target.value);
                    setError('');
                  }}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {t('calendar.sectionLabel')}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SECTIONS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSection(s.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium text-left border transition ${
                      section === s.id
                        ? `${s.color} ring-1 ring-cyan-400`
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    {getSectionLabel(s.id, t)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {t('calendar.detailsLabel')}
              </label>
              <textarea
                rows={3}
                placeholder={t('calendar.detailsPlaceholder')}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              {existingEvent ? (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="flex items-center space-x-1 px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-950/40 rounded-lg transition"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{t('calendar.delete')}</span>
                </button>
              ) : <div />}

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  {t('calendar.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-500 rounded-lg shadow-lg shadow-cyan-600/20 transition"
                >
                  {existingEvent ? t('calendar.save') : t('calendar.add')}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

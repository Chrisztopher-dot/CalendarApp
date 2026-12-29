import React, { useState, useEffect } from 'react';
import { X, Trash2, Repeat } from 'lucide-react';
import { createItem, updateItem, deleteItem } from '../../services/storage';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import { LIFE_SECTIONS, getLocalTodayStr, getSectionLabel } from '../../utils/formatters.js';

export const SECTIONS = LIFE_SECTIONS;

export default function EventModal({ isOpen, onClose, selectedDate, existingEvent, occurrenceDate, defaultSection, userEmail }) {
  const { t, lang } = useLanguage();
  const { confirm, toast } = useFeedback();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(selectedDate || getLocalTodayStr());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [section, setSection] = useState(defaultSection || 'Work');
  const [description, setDescription] = useState('');
  const [recurrence, setRecurrence] = useState('none');
  const [recurrenceEnd, setRecurrenceEnd] = useState('');
  const [energy, setEnergy] = useState('neutral');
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
      setRecurrence(existingEvent.recurrence || 'none');
      setRecurrenceEnd(existingEvent.recurrenceEnd || '');
      setEnergy(existingEvent.energy || 'neutral');
    } else {
      setTitle('');
      setDate(selectedDate || getLocalTodayStr());
      setStartTime('09:00');
      setEndTime('10:00');
      setSection(defaultSection || 'Work');
      setDescription('');
      setRecurrence('none');
      setRecurrenceEnd('');
      setEnergy('neutral');
    }
  }, [existingEvent, selectedDate, defaultSection, isOpen]);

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

    if (recurrence !== 'none' && recurrenceEnd && recurrenceEnd < date) {
      setError(lang === 'sv' ? 'Slutdatum kan inte vara före startdatum.' : 'Repeat end date cannot be before the event date.');
      return;
    }

    const eventPayload = {
      title: title.trim(),
      date,
      startTime,
      endTime,
      section,
      description: description.trim(),
      recurrence,
      recurrenceEnd: recurrence !== 'none' ? recurrenceEnd : '',
      energy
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
      const snapshot = { ...existingEvent };
      deleteItem(userEmail, 'events', existingEvent.id);
      toast(
        lang === 'sv' ? 'Händelsen togs bort' : 'Event deleted',
        'info',
        5000,
        {
          label: lang === 'sv' ? 'Ångra' : 'Undo',
          onClick: () => createItem(userEmail, 'events', snapshot),
        }
      );
      onClose();
    }
  };

  const handleSkipOccurrence = () => {
    if (!existingEvent?.id || !occurrenceDate) return;
    const prevExcluded = Array.isArray(existingEvent.excludedDates) ? existingEvent.excludedDates : [];
    if (prevExcluded.includes(occurrenceDate)) {
      onClose();
      return;
    }
    const nextExcluded = [...prevExcluded, occurrenceDate];
    updateItem(userEmail, 'events', existingEvent.id, { excludedDates: nextExcluded });
    toast(
      lang === 'sv' ? `Hoppade över ${occurrenceDate}` : `Skipped ${occurrenceDate}`,
      'info',
      5000,
      {
        label: lang === 'sv' ? 'Ångra' : 'Undo',
        onClick: () => updateItem(userEmail, 'events', existingEvent.id, { excludedDates: prevExcluded }),
      }
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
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
                {lang === 'sv' ? 'Energipåverkan' : 'Energy Budget Tag'}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'draining', label: lang === 'sv' ? '🔋 Krävande' : '🔋 Draining' },
                  { id: 'neutral', label: lang === 'sv' ? '➖ Neutral' : '➖ Neutral' },
                  { id: 'energizing', label: lang === 'sv' ? '⚡ Energigivande' : '⚡ Energizing' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setEnergy(opt.id)}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition ${
                      energy === opt.id
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="flex items-center space-x-1.5 text-xs font-medium text-slate-300 mb-1">
                  <Repeat className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{t('calendar.repeatLabel')}</span>
                </label>
                <select
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value="none">{t('calendar.repeatNone')}</option>
                  <option value="daily">{t('calendar.repeatDaily')}</option>
                  <option value="weekly">{t('calendar.repeatWeekly')}</option>
                  <option value="monthly">{t('calendar.repeatMonthly')}</option>
                </select>
              </div>
              {recurrence !== 'none' && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('calendar.repeatUntil')}
                  </label>
                  <input
                    type="date"
                    min={date}
                    value={recurrenceEnd}
                    onChange={(e) => setRecurrenceEnd(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
              )}
            </div>

            {existingEvent?.recurrence && existingEvent.recurrence !== 'none' && (
              <p className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-800/50 rounded-lg px-3 py-2">
                {t('calendar.recurringEditHint')}
              </p>
            )}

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

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800">
              {existingEvent ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="flex items-center space-x-1 px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-950/40 rounded-lg transition"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{t('calendar.delete')}</span>
                  </button>
                  {existingEvent.recurrence && existingEvent.recurrence !== 'none' && occurrenceDate && (
                    <button
                      type="button"
                      onClick={handleSkipOccurrence}
                      className="px-2.5 py-2 text-xs font-medium text-amber-300 hover:bg-amber-950/40 rounded-lg transition"
                    >
                      {lang === 'sv' ? 'Hoppa över detta datum' : 'Skip this date'}
                    </button>
                  )}
                </div>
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

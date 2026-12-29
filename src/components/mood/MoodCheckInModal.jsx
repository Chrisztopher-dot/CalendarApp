import React, { useState, useEffect, useRef } from 'react';
import { X, Smile, Check, Sun, Sunset, Moon, Mic, MicOff } from 'lucide-react';
import { upsertMoodEntry, deleteItem } from '../../services/storage';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import { MOOD_LEVELS, ACTIVITY_TAGS } from '../../data/moodConstants.js';
import { getLocalTodayStr, translateOrFallback } from '../../utils/formatters.js';

export default function MoodCheckInModal({ 
  isOpen, 
  onClose, 
  defaultDate, 
  defaultSlot = 'morning', 
  existingMood,
  moods = [],
  userEmail 
}) {
  const { t, lang } = useLanguage();
  const { confirm } = useFeedback();
  const [date, setDate] = useState(defaultDate || getLocalTodayStr());
  const [slot, setSlot] = useState(defaultSlot);
  const [score, setScore] = useState(4);
  const [activities, setActivities] = useState([]);
  const [note, setNote] = useState('');
  const [matchedMood, setMatchedMood] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  const SpeechRecognitionAPI =
    typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

  useEffect(() => {
    if (!isOpen && recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore abort errors
      }
      recognitionRef.current = null;
      setIsListening(false);
    }
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore abort errors
        }
        recognitionRef.current = null;
      }
    };
  }, [isOpen]);

  const handleVoiceNote = () => {
    if (!SpeechRecognitionAPI) return;
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
      setIsListening(false);
      return;
    }
    try {
      const rec = new SpeechRecognitionAPI();
      recognitionRef.current = rec;
      rec.lang = lang === 'sv' ? 'sv-SE' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setIsListening(true);
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setNote((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => {
        recognitionRef.current = null;
        setIsListening(false);
      };
      rec.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
      };
      rec.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
    }
  };

  // Sync date & slot when modal opens
  useEffect(() => {
    if (!isOpen) return;
    const initialDate = existingMood?.date || defaultDate || getLocalTodayStr();
    const initialSlot = existingMood?.slot || defaultSlot || 'morning';
    setDate(initialDate);
    setSlot(initialSlot);
  }, [isOpen, existingMood, defaultDate, defaultSlot]);

  // Whenever date or slot (or modal open state) changes, populate any existing entry for (date, slot)
  useEffect(() => {
    if (!isOpen) return;
    const found =
      (existingMood && existingMood.date === date && existingMood.slot === slot
        ? existingMood
        : null) ||
      moods.find((m) => m.date === date && m.slot === slot) ||
      null;

    setMatchedMood(found);
    if (found) {
      setScore(found.score || 4);
      setActivities(found.activities || []);
      setNote(found.note || '');
    } else {
      setScore(4);
      setActivities([]);
      setNote('');
    }
  }, [isOpen, date, slot, existingMood, moods]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (['1', '2', '3', '4', '5'].includes(e.key)) {
        setScore(Number(e.key));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleActivity = (actId) => {
    if (activities.includes(actId)) {
      setActivities(activities.filter(a => a !== actId));
    } else {
      setActivities([...activities, actId]);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      date,
      slot,
      score,
      activities,
      note: note.trim()
    };

    const targetId =
      matchedMood?.id ||
      (existingMood && existingMood.date === date && existingMood.slot === slot ? existingMood.id : null);
    upsertMoodEntry(userEmail, payload, targetId);
    onClose();
  };

  const handleDelete = async () => {
    const targetId = matchedMood?.id || null;
    if (!targetId) return;
    const confirmed = await confirm({
      message: t('mood.deleteMoodConfirm'),
      confirmLabel: t('mood.deleteMood')
    });
    if (confirmed) {
      deleteItem(userEmail, 'moods', targetId);
      onClose();
    }
  };

  const activeMoodRecord = matchedMood;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4 py-8">
        <div
          onClick={(e) => e.stopPropagation()}
          className="loom-glass w-full max-w-xl rounded-2xl shadow-2xl p-6 relative animate-fade-in"
        >
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
            <div className="flex items-center space-x-2">
              <Smile className="w-5 h-5 text-amber-400" />
              <h3 className="text-base font-bold text-white">
                {activeMoodRecord ? t('mood.modalTitleEdit') : t('mood.modalTitleNew')}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('calendar.cancel')}
              className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Time Slot Selector (3x daily) */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wider">
                {t('mood.slotLabel')}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'morning', label: t('mood.morning'), icon: Sun, color: 'text-amber-400' },
                  { id: 'afternoon', label: t('mood.afternoon'), icon: Sunset, color: 'text-orange-400' },
                  { id: 'evening', label: t('mood.evening'), icon: Moon, color: 'text-indigo-400' },
                ].map((s) => {
                  const Icon = s.icon;
                  const isSelected = slot === s.id;
                  const isSlotLogged = moods.some((m) => m.date === date && m.slot === s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSlot(s.id)}
                      className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 sm:py-2.5 sm:px-3 rounded-xl border text-[11px] sm:text-xs font-medium transition relative ${
                        isSelected
                          ? 'bg-slate-800 border-cyan-500 text-white ring-1 ring-cyan-500 shadow-md'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0 ${s.color}`} />
                      <span className="leading-tight text-center">{s.label}</span>
                      {isSlotLogged && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0 sm:static absolute top-1.5 right-1.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Date Picker */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wider">
                {t('calendar.date')}
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full sm:w-1/2 px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            {/* Smiley Mood Scale (1 to 5) */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2 uppercase tracking-wider">
                {t('mood.chooseScore')}
              </label>
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {MOOD_LEVELS.map((m) => {
                  const isSelected = score === m.score;
                  const label = translateOrFallback(t, `mood.scoreLevels.${m.score}.label`, m.label);
                  return (
                    <button
                      key={m.score}
                      type="button"
                      onClick={() => setScore(m.score)}
                      className={`flex flex-col items-center justify-center p-1.5 sm:p-3 rounded-xl border transition-all active:scale-95 ${
                        isSelected
                          ? `bg-slate-800 ring-2 ring-cyan-400 mood-choice-active ${m.color}`
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:bg-slate-800/40'
                      }`}
                    >
                      <span className="text-xl sm:text-4xl filter drop-shadow mb-0.5 sm:mb-1">{m.emoji}</span>
                      <span className="text-[9px] sm:text-xs font-bold text-white leading-tight text-center whitespace-nowrap">{label}</span>
                      <span className="text-[9px] sm:text-[10px] text-slate-400">{m.score}/5</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Activity Multi-Tags */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2 uppercase tracking-wider">
                {t('mood.linkedActivities')}
              </label>
              <div className="flex flex-wrap gap-2">
                {ACTIVITY_TAGS.map((act) => {
                  const isSelected = activities.includes(act.id);
                  const actLabel = translateOrFallback(t, `mood.activities.${act.id}`, act.label);
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => toggleActivity(act.id)}
                      className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                        isSelected
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500 shadow-sm'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <span>{act.emoji}</span>
                      <span>{actLabel}</span>
                      {isSelected && <Check className="w-3 h-3 text-cyan-400 ml-1" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Note + gentle prompt on low mood */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1 uppercase tracking-wider">
                {t('mood.quickReflection')}
              </label>
              {score <= 2 && (
                <div className="mb-2 px-3 py-2 rounded-lg bg-amber-950/40 border border-amber-800/40 text-[11px] text-amber-300">
                  {lang === 'sv'
                    ? '💭 Reflektionstips: Vad är en liten sak som skulle kunna lätta lite på trycket idag?'
                    : '💭 Gentle prompt: What is one small thing that could take the edge off today?'}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={t('mood.reflectionPlaceholder')}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
                {SpeechRecognitionAPI && (
                  <button
                    type="button"
                    onClick={handleVoiceNote}
                    title={lang === 'sv' ? 'Diktera anteckning' : 'Dictate note'}
                    className={`px-3 py-2 rounded-lg border transition flex items-center justify-center ${
                      isListening
                        ? 'bg-rose-600 border-rose-500 text-white animate-pulse'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-cyan-400'
                    }`}
                  >
                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              {activeMoodRecord ? (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="text-xs font-medium text-rose-400 hover:underline"
                >
                  {t('mood.deleteMood')}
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
                  className="px-5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 rounded-lg shadow-lg shadow-cyan-600/25 transition"
                >
                  {t('mood.saveMood')}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

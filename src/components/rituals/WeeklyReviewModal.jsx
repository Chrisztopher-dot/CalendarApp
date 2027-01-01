import React, { useState, useEffect, useMemo, useRef } from 'react';
import { X, Sparkles, ArrowLeft, ArrowRight, FileText, Timer, Flame, Target, Smile } from 'lucide-react';
import { buildWeeklyReviewSummary } from '../../services/ritualUtils.ts';
import { createItem } from '../../services/storage.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import { useFocusTrap } from '../common/useFocusTrap.js';

export default function WeeklyReviewModal({ isOpen, onClose, userData, userEmail }) {
  const { t, lang } = useLanguage();
  const { toast } = useFeedback();

  const [step, setStep] = useState(0); // 0, 1, 2
  const [winText, setWinText] = useState('');
  const [lessonText, setLessonText] = useState('');
  const [nextFocusText, setNextFocusText] = useState('');
  const dialogRef = useRef(null);
  useFocusTrap(isOpen, dialogRef, { autoFocus: true });

  const summary = useMemo(
    () => buildWeeklyReviewSummary(userData || {}, new Date(), lang, t),
    [userData, lang, t]
  );

  useEffect(() => {
    if (!isOpen) return;
    setStep(0);
    setWinText('');
    setLessonText('');
    setNextFocusText('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleExportToJournal = () => {
    if (!userEmail) return;
    const markdown = summary.formatMarkdown({ winText, lessonText, nextFocusText });
    createItem(userEmail, 'notes', {
      title: t('ritualExtra.weeklyNoteTitle', { start: summary.startStr, end: summary.endStr }),
      section: 'Work',
      date: summary.endStr,
      content: markdown,
    });
    toast(t('weeklyReview.exportDone'), 'success');
    onClose();
  };

  const steps = [t('weeklyReview.step1'), t('weeklyReview.step2'), t('weeklyReview.step3')];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t('weeklyReview.title')}
      className="fixed inset-0 z-[90] overflow-y-auto bg-slate-950/80 backdrop-blur-xl"
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4 py-8">
        <div
          onClick={(e) => e.stopPropagation()}
          className="loom-glass w-full max-w-xl rounded-xl p-6 sm:p-8 space-y-6 animate-fade-in"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-purple-400">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{summary.startStr} – {summary.endStr}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mt-0.5">
                {t('weeklyReview.title')}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('backup.close')}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800/80"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Stepper */}
          <div className="grid grid-cols-3 gap-2">
            {steps.map((label, idx) => (
              <button
                key={label}
                type="button"
                aria-current={idx === step ? 'step' : undefined}
                onClick={() => setStep(idx)}
                className={`px-2 py-2 rounded-xl text-[11px] font-semibold border transition text-center ${
                  idx === step
                    ? 'bg-purple-600 text-white border-purple-500'
                    : idx < step
                    ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/30'
                    : 'bg-slate-950/60 text-slate-400 border-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Step Body */}
          {step === 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-amber-400 font-semibold">
                    <Smile className="w-3.5 h-3.5" />
                    <span>{t('weeklyReview.avgMood')}</span>
                  </div>
                  <div className="text-2xl font-mono tabular-nums font-semibold text-white">
                    {summary.avgMood !== null ? `${summary.avgMood}/5` : '—'}
                    {summary.moodDelta !== null && (
                      <span
                        className={`text-xs font-medium ml-2 ${
                          summary.moodDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {summary.moodDelta >= 0 ? `+${summary.moodDelta}` : summary.moodDelta}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] tabular-nums text-slate-500">{summary.moodCount} {t('ritualExtra.mdCheckins')}</div>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-800 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-sky-400 font-medium">
                    <Timer className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>{t('weeklyReview.pomodoros')}</span>
                  </div>
                  <div className="text-2xl font-mono tabular-nums font-semibold text-white">{summary.pomodoroCount}</div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500">
                    +{summary.energizingEvents} / −{summary.drainingEvents}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t('weeklyReview.topTags')}
                </div>
                {summary.topTags.length === 0 ? (
                  <p className="text-xs text-slate-500">—</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {summary.topTags.map((tg) => (
                      <span
                        key={tg.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-slate-800/80 text-slate-200 border border-slate-700/50"
                      >
                        <span>{tg.emoji}</span>
                        <span>{tg.label}</span>
                        <span className="text-slate-400">{tg.count}×</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
                  <Flame className="w-4 h-4" />
                  <span>{t('weeklyReview.habits')}</span>
                </div>
                <div className="text-3xl font-bold text-white">{summary.habitRatePct}%</div>
                <p className="text-[11px] text-slate-400">
                  {summary.totalHabitCheckoffs} / {summary.maxPossibleHabitCheckoffs}
                </p>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-all"
                    style={{ width: `${summary.habitRatePct}%` }}
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                  <Target className="w-4 h-4" />
                  <span>{t('weeklyReview.goals')}</span>
                </div>
                <div className="text-3xl font-bold text-white">{summary.avgGoalProgress}%</div>
                <p className="text-[11px] text-slate-400">
                  {summary.completedGoalsCount} / {summary.totalGoalsCount}
                </p>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${summary.avgGoalProgress}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('weeklyReview.winLabel')}
                </label>
                <textarea
                  rows={2}
                  value={winText}
                  onChange={(e) => setWinText(e.target.value)}
                  placeholder={t('weeklyReview.winPlaceholder')}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('weeklyReview.lessonLabel')}
                </label>
                <textarea
                  rows={2}
                  value={lessonText}
                  onChange={(e) => setLessonText(e.target.value)}
                  placeholder={t('weeklyReview.lessonPlaceholder')}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('weeklyReview.nextFocusLabel')}
                </label>
                <textarea
                  rows={2}
                  value={nextFocusText}
                  onChange={(e) => setNextFocusText(e.target.value)}
                  placeholder={t('weeklyReview.nextFocusPlaceholder')}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white disabled:opacity-30 hover:bg-slate-800 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('weeklyReview.back')}</span>
            </button>

            {step < 2 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(2, s + 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition"
              >
                <span>{t('weeklyReview.next')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleExportToJournal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{t('weeklyReview.exportBtn')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

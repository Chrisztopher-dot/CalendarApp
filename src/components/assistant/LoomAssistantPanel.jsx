import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Sparkles,
  Send,
  ShieldCheck,
  CalendarPlus,
  CalendarClock,
  Timer,
  BookOpen,
  Smile,
  Sun,
  Settings,
  Check,
  ArrowRight,
} from 'lucide-react';
import {
  loadAiConfig,
  DEFAULT_CONTEXT_SCOPES,
  buildAssistantContext,
  estimateContextTokens,
  createAssistantAdapter,
  validateProposedActions,
} from '../../services/aiAssistant.ts';
import {
  createItem,
  updateItem,
  deleteItem,
  upsertMoodEntry,
} from '../../services/storage.js';
import { getSectionLabel } from '../../utils/formatters.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import MarkdownContent from '../common/MarkdownContent.jsx';
import { useFocusTrap } from '../common/useFocusTrap.js';

const SCOPE_CONFIG = [
  { key: 'includeCalendar', labelKey: 'assistant.ctxCalendarFull' },
  { key: 'includeEnergyAndHabits', labelKey: 'assistant.ctxEnergyHabits' },
  { key: 'includeMood', labelKey: 'assistant.ctxMoodFull' },
  { key: 'includeGoals', labelKey: 'assistant.ctxGoalsFull' },
  { key: 'includeJournal', labelKey: 'assistant.ctxJournalFull' },
];

export default function LoomAssistantPanel({
  isOpen,
  onClose,
  userData,
  userEmail,
  onStartPomodoro,
  onOpenRitual,
  onOpenWeeklyReview,
  onOpenSettings,
  embedded = false,
}) {
  const { t, lang } = useLanguage();
  const { toast } = useFeedback();

  const [aiConfig, setAiConfig] = useState({ provider: 'local', apiKey: '' });
  const [scopes, setScopes] = useState(() => ({ ...DEFAULT_CONTEXT_SCOPES }));
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [actionStates, setActionStates] = useState({}); // { [cardKey]: 'applied' | 'dismissed' }
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);
  const dialogRef = useRef(null);
  useFocusTrap(isOpen && !embedded, dialogRef, { autoFocus: true });

  useEffect(() => {
    if (!isOpen) return;
    loadAiConfig().then(setAiConfig).catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || embedded) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, embedded, onClose]);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    endRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  }, [messages, loading]);

  const previewContext = useMemo(
    () => (isOpen ? buildAssistantContext(userData || {}, scopes) : null),
    [isOpen, userData, scopes]
  );

  const tokenEstimate = useMemo(
    () => estimateContextTokens(previewContext),
    [previewContext]
  );

  if (!isOpen) return null;

  const isByokActive =
    (aiConfig.provider === 'gemini' && Boolean(aiConfig.apiKey)) ||
    (aiConfig.provider === 'openai' &&
      (Boolean(aiConfig.apiKey) ||
        /^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(aiConfig.endpoint || '')));

  const quickPrompts = [
    t('assistantExtra.promptPlanDay'),
    t('assistantExtra.promptOverload'),
    t('assistantExtra.promptSummarizeWeek'),
    t('assistantExtra.promptActiveGoal'),
  ];

  const toggleScope = (key) => {
    setScopes((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSend = async (promptText) => {
    const trimmed = String(promptText ?? input).trim();
    if (!trimmed || loading) return;
    setError('');
    setInput('');
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: trimmed },
    ]);
    setLoading(true);

    try {
      const context = buildAssistantContext(userData || {}, scopes);
      const adapter = createAssistantAdapter(aiConfig);
      const reply = await adapter.respond(trimmed, context, lang, t);
      const knownEventIds = new Set(
        (userData?.events || [])
          .filter((ev) => ev?.id && !(ev.recurrence && ev.recurrence !== 'none'))
          .map((ev) => ev.id)
      );
      const safeActions = validateProposedActions(reply.proposedActions || [], {
        todayStr: context.date,
        knownEventIds,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply.text,
          proposedActions: safeActions,
          mode: reply.mode,
        },
      ]);
    } catch (err) {
      setError(err?.message || t('assistantExtra.errorReply'));
    } finally {
      setLoading(false);
    }
  };

  const markActionState = (cardKey, state) => {
    setActionStates((prev) => ({ ...prev, [cardKey]: state }));
  };

  const handleApplyAction = (cardKey, action) => {
    if (!userEmail || actionStates[cardKey]) return;
    const p = action.payload || {};

    if (action.type === 'create_event') {
      const created = createItem(userEmail, 'events', {
        title: p.title,
        date: p.date,
        startTime: p.startTime,
        endTime: p.endTime,
        section: p.section || 'Work',
        energy: p.energy || 'neutral',
        description: p.description || t('assistantExtra.createdFrom'),
      });
      markActionState(cardKey, 'applied');
      toast(t('assistantExtra.eventCreated'), 'info', 6000, {
        label: t('common.undo'),
        onClick: () => deleteItem(userEmail, 'events', created.id),
      });
    } else if (action.type === 'create_journal_note') {
      const created = createItem(userEmail, 'notes', {
        title: p.title,
        date: p.date,
        section: p.section || 'Work',
        content: p.content,
      });
      markActionState(cardKey, 'applied');
      toast(t('assistantExtra.savedJournal'), 'info', 6000, {
        label: t('common.undo'),
        onClick: () => deleteItem(userEmail, 'notes', created.id),
      });
    } else if (action.type === 'log_mood') {
      const existing = (userData?.moods || []).find(
        (m) => m.date === p.date && m.slot === p.slot
      );
      const saved = upsertMoodEntry(
        userEmail,
        {
          date: p.date,
          slot: p.slot,
          score: p.score,
          activities: Array.isArray(p.activities) ? p.activities : [],
          note: p.note || '',
        },
        existing?.id || null
      );
      markActionState(cardKey, 'applied');
      toast(t('assistantExtra.moodLogged', { score: p.score }), 'info', 6000, {
        label: t('common.undo'),
        onClick: () => {
          if (existing) {
            upsertMoodEntry(userEmail, existing, saved.id);
          } else {
            deleteItem(userEmail, 'moods', saved.id);
          }
        },
      });
    } else if (action.type === 'reschedule_event') {
      const target = (userData?.events || []).find((ev) => ev.id === p.eventId);
      if (!target) {
        toast(t('assistantExtra.eventMissing'), 'error');
        markActionState(cardKey, 'dismissed');
        return;
      }
      const prevDate = target.date;
      updateItem(userEmail, 'events', target.id, { date: p.toDate });
      markActionState(cardKey, 'applied');
      toast(
        t('eventExtra.movedToast', { title: target.title, date: p.toDate }),
        'info',
        6000,
        {
          label: t('common.undo'),
          onClick: () => updateItem(userEmail, 'events', target.id, { date: prevDate }),
        }
      );
    } else if (action.type === 'start_pomodoro') {
      markActionState(cardKey, 'applied');
      onClose();
      onStartPomodoro?.({ title: p.title || 'Focus Session', section: p.section || 'Work' });
    } else if (action.type === 'open_ritual') {
      markActionState(cardKey, 'applied');
      onClose();
      onOpenRitual?.(p.mode || 'morning');
    } else if (action.type === 'open_weekly_review') {
      markActionState(cardKey, 'applied');
      onClose();
      onOpenWeeklyReview?.();
    }
  };

  const getActionMeta = (type) => {
    switch (type) {
      case 'create_event':
        return { Icon: CalendarPlus, badgeKey: 'assistantExtra.typeEvent' };
      case 'create_journal_note':
        return { Icon: BookOpen, badgeKey: 'assistantExtra.typeJournal' };
      case 'log_mood':
        return { Icon: Smile, badgeKey: 'assistantExtra.typeMood' };
      case 'start_pomodoro':
        return { Icon: Timer, badgeKey: 'assistantExtra.typePomodoro' };
      case 'reschedule_event':
        return { Icon: CalendarClock, badgeKey: 'assistantExtra.typeReschedule' };
      case 'open_ritual':
        return { Icon: Sun, badgeKey: 'assistantExtra.typeRitual' };
      default:
        return { Icon: Sparkles, badgeKey: 'assistantExtra.typeReview' };
    }
  };

  const renderActionDetails = (action) => {
    const p = action.payload || {};
    if (action.type === 'create_event') {
      return (
        <div className="space-y-1 text-[11px] text-slate-400">
          <div className="font-semibold text-slate-200 truncate">{p.title}</div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span>{p.date} · {p.startTime}–{p.endTime}</span>
            <span className="px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-300 text-[10px]">
              {getSectionLabel(p.section, t)}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-300 text-[10px]">
              {p.energy === 'draining'
                ? t('eventExtra.energyDraining')
                : p.energy === 'energizing'
                ? t('eventExtra.energyEnergizing')
                : t('eventExtra.energyNeutral')}
            </span>
          </div>
        </div>
      );
    }
    if (action.type === 'create_journal_note') {
      return (
        <div className="space-y-1 text-[11px] text-slate-400">
          <div className="font-semibold text-slate-200 truncate">{p.title}</div>
          <p className="line-clamp-2 leading-relaxed">{p.content}</p>
        </div>
      );
    }
    if (action.type === 'log_mood') {
      return (
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="font-mono tabular-nums font-medium text-sky-300">{p.score}/5</span>
          <span className="font-mono tabular-nums">{p.date} · {t(`mood.${p.slot}`)}</span>
          {p.note && <span className="truncate max-w-full text-slate-400">“{p.note}”</span>}
        </div>
      );
    }
    if (action.type === 'reschedule_event') {
      return (
        <div className="space-y-1 text-[11px] text-slate-400">
          <div className="font-semibold text-slate-200 truncate">{p.eventTitle || p.eventId}</div>
          <div className="flex items-center gap-1.5 text-sky-300 font-medium">
            <span>{p.fromDate || '—'}</span>
            <ArrowRight className="w-3 h-3" />
            <span>{p.toDate}</span>
          </div>
          {p.reason && <p className="text-[10px] text-slate-400">{p.reason}</p>}
        </div>
      );
    }
    if (action.type === 'start_pomodoro') {
      return (
        <div className="text-[11px] text-slate-400">
          <span className="font-semibold text-slate-200">{p.title}</span> · {p.durationMinutes || 25}m · {getSectionLabel(p.section, t)}
        </div>
      );
    }
    return null;
  };

  const innerContent = (
      <div
        onClick={(e) => e.stopPropagation()}
        className={
          embedded
            ? 'flex flex-col h-full min-h-0'
            : 'loom-glass w-full max-w-md h-full border-l border-slate-800 flex flex-col animate-fade-in pb-[env(safe-area-inset-bottom)]'
        }
      >
        {/* Header */}
        <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-sky-400 flex-shrink-0" strokeWidth={1.6} />
            <span className="text-xs font-medium text-white truncate">{t('assistant.title')}</span>
            <span
              className={`text-[10px] font-medium px-1.5 py-0.5 rounded-md border whitespace-nowrap ${
                isByokActive
                  ? 'bg-sky-950/60 text-sky-300 border-sky-500/30'
                  : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/25'
              }`}
            >
              {isByokActive ? t('assistant.byokBadge') : t('assistant.localBadge')}
            </span>
          </div>

          <div className="flex items-center gap-0.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!embedded) onClose?.();
                onOpenSettings?.();
              }}
              aria-label={t('assistant.settingsTitle')}
              title={t('assistant.settingsTitle')}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/60 transition"
            >
              <Settings className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
            {!embedded && (
              <button
                type="button"
                onClick={onClose}
                aria-label={t('backup.close')}
                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/60 transition"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            )}
          </div>
        </div>

        {/* Privacy Notice + 5 Granular Opt-in Context Toggles */}
        <div className="px-4 py-3 border-b border-slate-800/80 space-y-2.5 bg-slate-950/40">
          <div className="flex items-start justify-between gap-2 text-[11px] text-slate-400 leading-snug">
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0 mt-0.5" />
              <span>{isByokActive ? t('assistant.privacyByok') : t('assistant.privacyLocal')}</span>
            </div>
            <span
              title={t('assistantExtra.tokenHint')}
              className="text-[10px] font-mono text-slate-500 whitespace-nowrap flex-shrink-0 mt-0.5"
            >
              ~{tokenEstimate} tok
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {t('assistant.contextTitle')}
            </div>
            <div className="grid grid-cols-1 gap-1">
              {SCOPE_CONFIG.map(({ key, labelKey }) => {
                const checked = Boolean(scopes[key]);
                return (
                  <label
                    key={key}
                    className={`flex items-center gap-2 px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer transition ${
                      checked
                        ? 'bg-sky-500/10 border-sky-500/35 text-sky-300'
                        : 'bg-slate-950/40 border-slate-800/80 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleScope(key)}
                      className="w-3.5 h-3.5 rounded accent-sky-500 flex-shrink-0"
                    />
                    <span className="truncate">{t(labelKey)}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Contextual Quick Prompt Strip (visible both at top of empty state and while chatting) */}
        <div className="px-4 py-2 border-b border-slate-800/60 flex gap-1.5 overflow-x-auto bg-slate-950/30">
          {quickPrompts.map((qp) => (
            <button
              key={qp}
              type="button"
              disabled={loading}
              onClick={() => handleSend(qp)}
              className="px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 hover:border-sky-500/50 text-[10px] font-medium text-slate-300 hover:text-sky-300 whitespace-nowrap transition disabled:opacity-50"
            >
              {qp}
            </button>
          ))}
        </div>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="py-6 text-center space-y-2 px-3">
              <p className="text-xs text-slate-400 leading-relaxed">
                {t('assistant.emptyHint')}
              </p>
              <p className="text-[11px] text-slate-500">
                {t('assistantExtra.hitlHint')}
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={msg.role === 'user' ? 'flex justify-end' : 'space-y-2.5'}
              >
                <div
                  className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-sky-600 text-white max-w-[85%]'
                      : 'bg-slate-950/70 border border-slate-800 text-slate-200'
                  }`}
                >
                  {msg.role === 'assistant' ? (
                    <MarkdownContent content={msg.text} className="text-xs" />
                  ) : (
                    msg.text
                  )}
                </div>

                {msg.proposedActions && msg.proposedActions.length > 0 && (
                  <div className="space-y-2 pl-1">
                    {msg.proposedActions.map((act) => {
                      const cardKey = `${msg.id}:${act.id}`;
                      const state = actionStates[cardKey];
                      const { Icon: ActIcon, badgeKey } = getActionMeta(act.type);
                      return (
                        <div
                          key={cardKey}
                          className={`rounded-xl p-3 border space-y-2 transition ${
                            state === 'applied'
                              ? 'bg-emerald-950/30 border-emerald-500/35'
                              : state === 'dismissed'
                              ? 'bg-slate-950/40 border-slate-800/60 opacity-60'
                              : 'bg-slate-900/90 border-slate-700/80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-400">
                              <ActIcon className="w-3.5 h-3.5" />
                              <span>{t(badgeKey)}</span>
                            </div>
                            {state === 'applied' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                                <Check className="w-3 h-3" />
                                {t('assistantExtra.statusApplied')}
                              </span>
                            )}
                            {state === 'dismissed' && (
                              <span className="text-[10px] font-medium text-slate-500">
                                {t('assistantExtra.statusDismissed')}
                              </span>
                            )}
                          </div>

                          {renderActionDetails(act)}

                          {!state && (
                            <div className="flex items-center justify-end gap-2 pt-1.5 border-t border-slate-800/70">
                              <button
                                type="button"
                                onClick={() => markActionState(cardKey, 'dismissed')}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition"
                              >
                                {t('assistantExtra.btnDismiss')}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApplyAction(cardKey, act)}
                                className="px-3 py-1 rounded-lg text-[11px] font-semibold bg-sky-600 hover:bg-sky-500 text-white transition"
                              >
                                {t('assistantExtra.btnConfirm')}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))
          )}

          {loading && (
            <div role="status" aria-live="polite" className="text-xs text-slate-400 animate-pulse">
              {t('assistant.thinking')}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/35 text-xs text-rose-300">
              {error}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 border-t border-slate-800 flex items-center gap-2 bg-slate-950/30 flex-shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('assistant.placeholder')}
            className="flex-1 px-3 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label={t('assistant.send')}
            className="p-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white transition"
          >
            <Send className="w-3.5 h-3.5" strokeWidth={1.6} />
          </button>
        </form>
      </div>
  );

  if (embedded) return innerContent;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t('assistant.title')}
      className="fixed inset-0 z-[85] overflow-hidden bg-slate-950/65 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      {innerContent}
    </div>
  );
}

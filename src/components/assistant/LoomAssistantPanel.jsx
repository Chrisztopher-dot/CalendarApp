import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Sparkles,
  Send,
  ShieldCheck,
  CalendarPlus,
  Timer,
  BookOpen,
  Sun,
  Calendar,
  Settings,
} from 'lucide-react';
import {
  loadAiConfig,
  buildAssistantContext,
  createAssistantAdapter,
} from '../../services/aiAssistant.js';
import { createItem } from '../../services/storage.js';
import { getLocalTodayStr } from '../../utils/formatters.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import MarkdownContent from '../common/MarkdownContent.jsx';

export default function LoomAssistantPanel({
  isOpen,
  onClose,
  userData,
  userEmail,
  onStartPomodoro,
  onOpenRitual,
  onOpenWeeklyReview,
  onOpenSettings,
}) {
  const { t, lang } = useLanguage();
  const { toast } = useFeedback();

  const [aiConfig, setAiConfig] = useState({ provider: 'local', apiKey: '' });
  const [includeCalendar, setIncludeCalendar] = useState(true);
  const [includeMood, setIncludeMood] = useState(true);
  const [includeGoals, setIncludeGoals] = useState(true);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    loadAiConfig().then(setAiConfig).catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!isOpen) return null;

  const isByokActive =
    (aiConfig.provider === 'gemini' && Boolean(aiConfig.apiKey)) ||
    (aiConfig.provider === 'openai' && (Boolean(aiConfig.apiKey) || /^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(aiConfig.endpoint || '')));

  const quickPrompts =
    lang === 'sv'
      ? [
          'Sammanfatta min dag',
          'Hur ser min energibelastning ut?',
          'Visa mina humörkorrelationer',
          'Föreslå fokuspass & mål',
        ]
      : [
          'Summarize my day',
          'Check my energy overload',
          'Review mood correlations',
          'Suggest focus plan & break',
        ];

  const handleSend = async (promptText) => {
    const trimmed = String(promptText ?? input).trim();
    if (!trimmed || loading) return;
    setError('');
    setInput('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }]);
    setLoading(true);

    try {
      const context = buildAssistantContext(userData || {}, {
        includeCalendar,
        includeMood,
        includeGoals,
      });
      const adapter = createAssistantAdapter(aiConfig);
      const reply = await adapter.respond(trimmed, context, lang);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply.text,
          actions: reply.actions || [],
          mode: reply.mode,
        },
      ]);
    } catch (err) {
      setError(err?.message || (lang === 'sv' ? 'Kunde inte hämta svar.' : 'Could not get a response.'));
    } finally {
      setLoading(false);
    }
  };

  const handleExecuteAction = (action) => {
    const todayStr = getLocalTodayStr();
    const p = action.payload || {};
    if (action.type === 'create_event') {
      createItem(userEmail, 'events', {
        title: p.title || (lang === 'sv' ? 'Fokusblock' : 'Focus Block'),
        date: todayStr,
        startTime: p.startTime || '11:00',
        endTime: p.endTime || '11:45',
        section: p.section || 'Work',
        energy: p.energy || 'neutral',
        description: lang === 'sv' ? 'Skapad från Loom Assistant.' : 'Created from Loom Assistant.',
      });
      toast(lang === 'sv' ? 'Händelse skapad i kalendern!' : 'Calendar event created!', 'success');
    } else if (action.type === 'start_pomodoro') {
      onClose();
      onStartPomodoro?.({ title: p.title || 'Focus Session', section: p.section || 'Work' });
    } else if (action.type === 'save_journal') {
      createItem(userEmail, 'notes', {
        title: p.title || `Loom Assistant (${todayStr})`,
        date: todayStr,
        section: p.section || 'Work',
        content: p.content || '',
      });
      toast(lang === 'sv' ? 'Sparad i Anteckningar!' : 'Saved to Journal!', 'success');
    } else if (action.type === 'open_ritual') {
      onClose();
      onOpenRitual?.(p.mode || 'morning');
    } else if (action.type === 'open_weekly_review') {
      onClose();
      onOpenWeeklyReview?.();
    }
  };

  const getActionIcon = (type) => {
    if (type === 'create_event') return CalendarPlus;
    if (type === 'start_pomodoro') return Timer;
    if (type === 'save_journal') return BookOpen;
    if (type === 'open_ritual') return Sun;
    return Sparkles;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[85] overflow-hidden bg-slate-950/65 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="loom-glass w-full max-w-md h-full border-l border-slate-800 shadow-2xl flex flex-col animate-fade-in"
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 flex-shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white truncate">{t('assistant.title')}</h2>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${
                    isByokActive
                      ? 'bg-sky-950/60 text-sky-300 border-sky-500/30'
                      : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30'
                  }`}
                >
                  {isByokActive ? t('assistant.byokBadge') : t('assistant.localBadge')}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings?.();
              }}
              aria-label={t('assistant.settingsTitle')}
              title={t('assistant.settingsTitle')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('backup.close')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Privacy Notice + Opt-in Context Toggles */}
        <div className="px-4 py-3 border-b border-slate-800/80 space-y-2.5 bg-slate-950/40">
          <div className="flex items-start gap-2 text-[11px] text-slate-400 leading-snug">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0 mt-0.5" />
            <span>{isByokActive ? t('assistant.privacyByok') : t('assistant.privacyLocal')}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mr-1">
              {t('assistant.contextTitle')}:
            </span>
            {[
              { key: 'cal', active: includeCalendar, toggle: () => setIncludeCalendar((v) => !v), label: t('assistant.ctxCalendar') },
              { key: 'mood', active: includeMood, toggle: () => setIncludeMood((v) => !v), label: t('assistant.ctxMood') },
              { key: 'goals', active: includeGoals, toggle: () => setIncludeGoals((v) => !v), label: t('assistant.ctxGoals') },
            ].map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.toggle}
                className={`text-[10px] font-medium px-2.5 py-1 rounded-full border transition ${
                  chip.active
                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                    : 'bg-slate-950/60 text-slate-500 border-slate-800 hover:text-slate-300'
                }`}
              >
                {chip.active ? '✓ ' : ''}{chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-4 py-6">
              <p className="text-xs text-slate-400 text-center leading-relaxed px-2">
                {t('assistant.emptyHint')}
              </p>
              <div className="grid grid-cols-1 gap-2">
                {quickPrompts.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    onClick={() => handleSend(qp)}
                    className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-sky-500/40 text-left text-xs font-medium text-slate-200 transition flex items-center justify-between gap-2"
                  >
                    <span>{qp}</span>
                    <Calendar className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={msg.role === 'user' ? 'flex justify-end' : 'space-y-2'}
              >
                <div
                  className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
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

                {msg.actions && msg.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pl-1">
                    {msg.actions.map((act, idx) => {
                      const ActIcon = getActionIcon(act.type);
                      return (
                        <button
                          key={`${msg.id}-act-${idx}`}
                          type="button"
                          onClick={() => handleExecuteAction(act)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700/70 hover:border-sky-500/50 text-[11px] font-semibold text-sky-300 transition"
                        >
                          <ActIcon className="w-3.5 h-3.5" />
                          <span>{act.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))
          )}

          {loading && (
            <div className="text-xs text-slate-400 animate-pulse">{t('assistant.thinking')}</div>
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
          className="p-3.5 border-t border-slate-800 flex items-center gap-2 bg-slate-950/40"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('assistant.placeholder')}
            className="flex-1 px-3.5 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label={t('assistant.send')}
            className="p-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white transition"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import {
  X,
  RefreshCw,
  Link2,
  Trash2,
  Plus,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Calendar,
} from 'lucide-react';
import { createItem, updateItem, deleteItem, getUserData, saveUserData, isSafeHttpUrl } from '../../services/storage.js';
import { parseICSAsync } from '../../services/computeWorkerClient.ts';
import { LIFE_SECTIONS, getSectionLabel } from '../../utils/formatters.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';

export default function CalendarSyncModal({ isOpen, onClose, userEmail, feeds = [] }) {
  const { t, bcp47 } = useLanguage();
  const { toast } = useFeedback();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [section, setSection] = useState('Work');
  const [syncingId, setSyncingId] = useState(null);
  const [error, setError] = useState('');

  const googleConfigured = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);
  const outlookConfigured = Boolean(import.meta.env.VITE_MS_CLIENT_ID);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const syncFeed = async (feed) => {
    setError('');
    if (!isSafeHttpUrl(feed?.url)) {
      setError(t('calendarSync.invalidUrl'));
      return;
    }
    setSyncingId(feed.id);
    try {
      let text = '';
      // Prefer same-origin proxy endpoint (avoids CORS in dev/proxied hosts)
      const proxyRes = await fetch(`/api/ics-proxy?url=${encodeURIComponent(feed.url)}`);
      if (proxyRes.ok) {
        text = await proxyRes.text();
      } else {
        // Fallback: try direct fetch (works for CORS-enabled public feeds)
        const directRes = await fetch(feed.url);
        if (!directRes.ok) {
          throw new Error(`Feed returned HTTP ${directRes.status}`);
        }
        text = await directRes.text();
      }

      const parsed = await parseICSAsync(text);
      if (parsed.length === 0) {
        throw new Error(t('calendarSync.noEventsInFeed'));
      }

      const data = getUserData(userEmail);
      const existingEvents = Array.isArray(data?.events) ? data.events : [];
      const existingKeys = new Set(
        existingEvents.map((e) => `${e.sourceFeedId || ''}|${e.title}|${e.date}|${e.startTime || ''}`)
      );

      let added = 0;
      const newEvents = [];
      for (const ev of parsed) {
        const key = `${feed.id}|${ev.title}|${ev.date}|${ev.startTime || ''}`;
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          newEvents.push({
            ...ev,
            section: ev.section && ev.section !== 'Activities' ? ev.section : (feed.section || 'Work'),
            sourceFeedId: feed.id,
            id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
          added += 1;
        }
      }

      if (data && newEvents.length > 0) {
        data.events = [...existingEvents, ...newEvents];
        saveUserData(userEmail, data);
      }

      updateItem(userEmail, 'calendarFeeds', feed.id, {
        lastSyncedAt: new Date().toISOString(),
        lastEventCount: parsed.length,
      });

      toast(t('calendarSync.syncedToast', { name: feed.name, count: added }), 'success');
    } catch (err) {
      setError(err?.message || t('calendarSync.syncFailed'));
    } finally {
      setSyncingId(null);
    }
  };

  const handleAddFeed = async (e) => {
    e.preventDefault();
    setError('');
    const trimmedUrl = url.trim();
    const trimmedName = name.trim() || 'Subscribed Calendar';

    if (!/^https?:\/\//i.test(trimmedUrl)) {
      setError(t('calendarSync.enterValidUrl'));
      return;
    }

    const created = createItem(userEmail, 'calendarFeeds', {
      name: trimmedName,
      url: trimmedUrl,
      section,
      lastSyncedAt: null,
      lastEventCount: 0,
    });

    setName('');
    setUrl('');
    await syncFeed(created);
  };

  const handleDeleteFeed = (feed) => {
    deleteItem(userEmail, 'calendarFeeds', feed.id);
    toast(t('calendarSync.removedFeed', { name: feed.name }), 'info');
  };

  const handleOAuthInfo = (provider) => {
    toast(t('calendarSync.oauthInfo', { provider }), 'info', 5000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] overflow-y-auto bg-slate-950/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4 py-8">
        <div
          onClick={(e) => e.stopPropagation()}
          className="loom-glass w-full max-w-xl rounded-xl p-6 space-y-5 animate-fade-in"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center space-x-2">
              <Link2 className="w-5 h-5 text-cyan-400" />
              <h3 className="text-base font-bold text-white">
                {t('calendarSync.title')}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {error && (
            <div className="p-3 bg-rose-950/60 border border-rose-800 text-xs text-rose-300 rounded-xl flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. OAuth Connectors (Google & Outlook) */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t('calendarSync.oauthTitle')}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleOAuthInfo('Google Calendar')}
                className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-cyan-500/40 text-left transition flex items-start justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Google Calendar</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {googleConfigured
                      ? t('calendarSync.oauthReady')
                      : t('calendarSync.oauthNeedsGoogle')}
                  </p>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => handleOAuthInfo('Microsoft Outlook')}
                className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-blue-500/40 text-left transition flex items-start justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-blue-400" />
                    <span>Outlook / Microsoft 365</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {outlookConfigured
                      ? t('calendarSync.oauthReady')
                      : t('calendarSync.oauthNeedsMs')}
                  </p>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
              </button>
            </div>
          </div>

          {/* 2. Live .ics Feed Subscriptions */}
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {t('calendarSync.liveFeedsTitle')}
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {t('calendarSync.liveFeedsDesc')}
              </p>
            </div>

            <form onSubmit={handleAddFeed} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('calendarSync.namePlaceholder')}
                  className="px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                >
                  {LIFE_SECTIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {getSectionLabel(s.id, t)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="url"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://calendar.google.com/calendar/ical/..."
                  className="flex-1 px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3.5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-lg transition flex-shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('common.add')}</span>
                </button>
              </div>
            </form>

            {feeds.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center">
                {t('calendarSync.noFeeds')}
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {feeds.map((feed) => (
                  <div
                    key={feed.id}
                    className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">{feed.name}</div>
                      <div className="text-[10px] text-slate-500 truncate">{feed.url}</div>
                      {feed.lastSyncedAt && (
                        <div className="text-[10px] text-emerald-400 flex items-center gap-1 mt-0.5">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>
                            {feed.lastEventCount || 0} {t('common.events')} ·{' '}
                            {new Date(feed.lastSyncedAt).toLocaleString(bcp47)}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        disabled={syncingId === feed.id}
                        onClick={() => syncFeed(feed)}
                        title={t('calendarSync.syncNow')}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 disabled:opacity-50 transition"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncingId === feed.id ? 'animate-spin' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteFeed(feed)}
                        title={t('common.remove')}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-950/60 text-slate-400 hover:text-red-400 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

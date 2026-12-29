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
import { parseICS } from '../../services/icsUtils.js';
import { LIFE_SECTIONS, getSectionLabel } from '../../utils/formatters.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';

export default function CalendarSyncModal({ isOpen, onClose, userEmail, feeds = [] }) {
  const { t, lang } = useLanguage();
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
      setError(
        lang === 'sv'
          ? 'Ogiltig kalender-URL. Endast http:// och https:// tillåts.'
          : 'Invalid calendar URL. Only http:// and https:// are allowed.'
      );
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

      const parsed = parseICS(text);
      if (parsed.length === 0) {
        throw new Error(
          lang === 'sv'
            ? 'Inga giltiga händelser hittades i .ics-flödet.'
            : 'No valid events found in the .ics feed.'
        );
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

      toast(
        lang === 'sv'
          ? `Synkade "${feed.name}" (+${added} nya händelser)`
          : `Synced "${feed.name}" (+${added} new events)`,
        'success'
      );
    } catch (err) {
      setError(err?.message || (lang === 'sv' ? 'Kunde inte synka kalendern.' : 'Failed to sync calendar feed.'));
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
      setError(
        lang === 'sv'
          ? 'Ange en giltig http:// eller https:// .ics-URL.'
          : 'Please enter a valid http:// or https:// .ics URL.'
      );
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
    toast(
      lang === 'sv' ? `Tog bort flödet "${feed.name}"` : `Removed feed "${feed.name}"`,
      'info'
    );
  };

  const handleOAuthInfo = (provider) => {
    toast(
      lang === 'sv'
        ? `${provider} OAuth kräver backend + Client ID i miljövariabler.`
        : `${provider} OAuth requires a backend + Client ID configured in env vars.`,
      'info',
      5000
    );
  };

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
          className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-5"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center space-x-2">
              <Link2 className="w-5 h-5 text-cyan-400" />
              <h3 className="text-base font-bold text-white">
                {lang === 'sv' ? 'Kopplade kalendrar & synk' : 'Connected Calendars & Sync'}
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
              {lang === 'sv' ? 'Direktkoppling (OAuth)' : 'Direct Account Sync (OAuth)'}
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
                      ? (lang === 'sv' ? 'Redo att ansluta via OAuth.' : 'Configured — backend callback required.')
                      : (lang === 'sv' ? 'Kräver VITE_GOOGLE_CLIENT_ID + backend' : 'Needs VITE_GOOGLE_CLIENT_ID + backend')}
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
                      ? (lang === 'sv' ? 'Redo att ansluta via OAuth.' : 'Configured — backend callback required.')
                      : (lang === 'sv' ? 'Kräver VITE_MS_CLIENT_ID + backend' : 'Needs VITE_MS_CLIENT_ID + backend')}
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
                {lang === 'sv' ? 'Live .ics-prenumerationer' : 'Live .ics Feed Subscriptions'}
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {lang === 'sv'
                  ? 'Klistra in din privata .ics-länk från Google, iCloud eller Outlook för att hämta händelser.'
                  : 'Paste your private .ics URL from Google, iCloud, or Outlook to pull events in.'}
              </p>
            </div>

            <form onSubmit={handleAddFeed} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={lang === 'sv' ? 'Namn (t.ex. Google Jobb)' : 'Name (e.g. Google Work)'}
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
                  <span>{lang === 'sv' ? 'Lägg till' : 'Add'}</span>
                </button>
              </div>
            </form>

            {feeds.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center">
                {lang === 'sv' ? 'Inga kalenderflöden tillagda ännu.' : 'No subscribed calendar feeds yet.'}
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
                            {feed.lastEventCount || 0} {lang === 'sv' ? 'händelser' : 'events'} ·{' '}
                            {new Date(feed.lastSyncedAt).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-US')}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        disabled={syncingId === feed.id}
                        onClick={() => syncFeed(feed)}
                        title={lang === 'sv' ? 'Synka nu' : 'Sync now'}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 disabled:opacity-50 transition"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncingId === feed.id ? 'animate-spin' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteFeed(feed)}
                        title={lang === 'sv' ? 'Ta bort' : 'Remove'}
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

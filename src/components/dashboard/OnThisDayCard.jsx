import React, { useState } from 'react';
import { format } from 'date-fns';
import { History, Lock, Unlock, Plus, Sparkles } from 'lucide-react';
import { createItem, deleteItem } from '../../services/storage.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';

export default function OnThisDayCard({ moods = [], notes = [], media = [], userEmail }) {
  const { lang } = useLanguage();
  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');
  const todayMMDD = format(today, 'MM-dd');
  const currentYear = today.getFullYear();

  const [showCapsuleForm, setShowCapsuleForm] = useState(false);
  const [unlockDate, setUnlockDate] = useState(`${currentYear + 1}-01-01`);
  const [message, setMessage] = useState('');

  // Past-year items matching today's MM-DD
  const pastMoods = moods.filter(
    (m) => m?.date && m.date.slice(5) === todayMMDD && Number(m.date.slice(0, 4)) < currentYear
  );
  const pastNotes = notes.filter(
    (n) => !n.unlockDate && n?.date && n.date.slice(5) === todayMMDD && Number(n.date.slice(0, 4)) < currentYear
  );
  const pastMedia = media.filter(
    (m) => m?.date && m.date.slice(5) === todayMMDD && Number(m.date.slice(0, 4)) < currentYear
  );

  // Future-Self Letters (stored as notes with `unlockDate`)
  const capsules = notes.filter((n) => Boolean(n.unlockDate));
  const unlockedCapsules = capsules.filter((n) => n.unlockDate <= todayStr);
  const sealedCount = capsules.length - unlockedCapsules.length;

  const hasPastMemories = pastMoods.length > 0 || pastNotes.length > 0 || pastMedia.length > 0;

  const handleSaveCapsule = (e) => {
    e.preventDefault();
    if (!message.trim() || !unlockDate) return;
    createItem(userEmail, 'notes', {
      title: lang === 'sv' ? `Brev till framtida jag (${unlockDate})` : `Letter to Future Self (${unlockDate})`,
      section: 'Activities',
      date: todayStr,
      unlockDate,
      content: message.trim(),
    });
    setMessage('');
    setShowCapsuleForm(false);
  };

  return (
    <div className="bento-tile bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-purple-400" />
          <h3 className="text-sm font-bold text-white">
            {lang === 'sv' ? 'Den här dagen & tidskapslar' : 'On This Day & Time Capsules'}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setShowCapsuleForm((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-purple-950/50 text-purple-300 border border-purple-800/50 hover:bg-purple-900/50 transition"
        >
          <Plus className="w-3 h-3" />
          <span>{lang === 'sv' ? 'Brev till framtiden' : 'Future-Self Letter'}</span>
        </button>
      </div>

      {showCapsuleForm && (
        <form onSubmit={handleSaveCapsule} className="p-3 rounded-xl bg-slate-950/70 border border-purple-800/40 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
            <span className="flex items-center gap-1.5 font-medium">
              <Lock className="w-3.5 h-3.5 text-purple-400" />
              {lang === 'sv' ? 'Låst tills:' : 'Locked until:'}
            </span>
            <input
              type="date"
              required
              min={todayStr}
              value={unlockDate}
              onChange={(e) => setUnlockDate(e.target.value)}
              className="px-2.5 py-1 text-xs bg-slate-900 border border-slate-800 rounded-lg text-white"
            />
          </div>
          <textarea
            rows={2}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={lang === 'sv' ? 'Skriv något till ditt framtida jag...' : 'Write a note to your future self...'}
            className="w-full px-3 py-2 text-xs bg-slate-900 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-500"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCapsuleForm(false)}
              className="px-3 py-1 text-[11px] text-slate-400 hover:text-white"
            >
              {lang === 'sv' ? 'Avbryt' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-3 py-1 text-[11px] font-semibold bg-purple-600 hover:bg-purple-500 text-white rounded-lg transition"
            >
              {lang === 'sv' ? 'Försegla brev' : 'Seal letter'}
            </button>
          </div>
        </form>
      )}

      {unlockedCapsules.length > 0 && (
        <div className="space-y-2">
          {unlockedCapsules.map((cap) => (
            <div key={cap.id} className="p-3 rounded-xl bg-purple-950/30 border border-purple-700/40 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-purple-300 font-semibold">
                <span className="flex items-center gap-1">
                  <Unlock className="w-3.5 h-3.5" />
                  {lang === 'sv' ? 'Upplåst tidskapsel' : 'Unlocked Time Capsule'} ({cap.date})
                </span>
                <button
                  type="button"
                  onClick={() => deleteItem(userEmail, 'notes', cap.id)}
                  className="text-[10px] text-slate-400 hover:text-rose-400"
                >
                  {lang === 'sv' ? 'Ta bort' : 'Remove'}
                </button>
              </div>
              <p className="text-xs text-slate-200 whitespace-pre-wrap">{cap.content}</p>
            </div>
          ))}
        </div>
      )}

      {hasPastMemories ? (
        <div className="space-y-2 text-xs">
          {pastMoods.map((m) => (
            <div key={m.id} className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between">
              <span className="text-slate-300">
                <Sparkles className="w-3 h-3 inline mr-1 text-amber-400" />
                {m.date} ({m.slot})
              </span>
              <span className="font-bold text-amber-300">★ {m.score}/5</span>
            </div>
          ))}
          {pastNotes.map((n) => (
            <div key={n.id} className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="font-semibold text-white">{n.title} ({n.date})</div>
              <p className="text-slate-400 line-clamp-2 mt-0.5">{n.content}</p>
            </div>
          ))}
          {pastMedia.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {pastMedia.map((p) => (
                <img key={p.id} src={p.thumbnailUrl || p.dataUrl} alt={p.title} className="w-full h-16 object-cover rounded-lg border border-slate-800" />
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          {lang === 'sv'
            ? 'Inga minnen från samma datum tidigare år ännu.'
            : 'No memories recorded on this date in previous years yet.'}
        </p>
      )}

      {sealedCount > 0 && (
        <div className="pt-2 border-t border-slate-800/70 text-[11px] text-purple-400 flex items-center gap-1.5">
          <Lock className="w-3 h-3" />
          <span>
            {sealedCount} {lang === 'sv' ? 'förseglade brev till framtiden' : 'sealed letter(s) waiting to unlock'}
          </span>
        </div>
      )}
    </div>
  );
}

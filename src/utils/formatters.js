import { format } from 'date-fns';

export const LIFE_SECTIONS = [
  { id: 'Work', key: 'work', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30', badge: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  { id: 'Health', key: 'health', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  { id: 'Activities', key: 'activities', color: 'bg-amber-500/20 text-amber-400 border-amber-500/30', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  { id: 'Hobbies', key: 'hobbies', color: 'bg-purple-500/20 text-purple-400 border-purple-500/30', badge: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
  { id: 'Production', key: 'production', color: 'bg-pink-500/20 text-pink-400 border-pink-500/30', badge: 'bg-pink-500/20 text-pink-300 border-pink-500/30' },
];

export function capitalizeFirst(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function getLocalTodayStr(date = new Date()) {
  return format(date, 'yyyy-MM-dd');
}

export function isSealedCapsule(note, todayStr = getLocalTodayStr()) {
  return Boolean(note && note.unlockDate && note.unlockDate > todayStr);
}

export function translateOrFallback(t, key, fallback) {
  const translated = t(key);
  return translated !== key ? translated : fallback;
}

export function getSectionLabel(sectionId, t) {
  if (!sectionId) return '';
  const normalized = sectionId === 'Socialize' ? 'Activities' : sectionId;
  const key = `sections.${normalized.toLowerCase()}`;
  const translated = t(key);
  return translated !== key ? translated : normalized;
}

export function getPeriodLabel(periodId, t) {
  if (!periodId) return '';
  const key = `goals.periods.${periodId}`;
  const translated = t(key);
  return translated !== key ? translated : periodId;
}

export function getDefaultMoodSlot(moods = [], dateStr = getLocalTodayStr(), now = new Date()) {
  const dayMoods = moods.filter((m) => m.date === dateStr);
  const logged = new Set(dayMoods.map((m) => m.slot));
  const hour = now.getHours();
  const timeSlot = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';

  if (!logged.has(timeSlot)) return timeSlot;
  for (const s of ['morning', 'afternoon', 'evening']) {
    if (!logged.has(s)) return s;
  }
  return timeSlot;
}

export function stripMarkdown(text = '') {
  if (!text) return '';
  return text
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/\n+/g, ' ')
    .trim();
}

export function getExtensionFromDataUrl(dataUrl = '') {
  if (dataUrl.startsWith('data:image/svg+xml')) return 'svg';
  if (dataUrl.startsWith('data:image/webp')) return 'webp';
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) return 'jpg';
  if (dataUrl.startsWith('data:image/gif')) return 'gif';
  return 'png';
}

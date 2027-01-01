/**
 * Storage Service
 * Implements strict per-user data isolation via localStorage["organizerData_<email>"].
 * Provides simple CRUD functions and export/import capabilities.
 */

import { generateDemoData } from '../data/demoData.js';
import { getLocalTodayStr } from '../utils/formatters.js';
import { idbGet, idbSet, idbDelete, isIndexedDBAvailable } from './idbStorage.js';

export const STORAGE_PREFIX = 'organizerData_';

// In-memory cache so datasets larger than the ~5 MB localStorage cap stay fast and synchronous.
const memoryCache = new Map();
const SYNC_CHANNEL_NAME = 'loom-data-sync';
let syncChannel = null;

function getSyncChannel() {
  if (syncChannel || typeof BroadcastChannel === 'undefined') return syncChannel;
  try {
    syncChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    if (typeof syncChannel.unref === 'function') {
      syncChannel.unref();
    }
  } catch {
    syncChannel = null;
  }
  return syncChannel;
}

function dispatchDataChanged(email, broadcast = true) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('organizerDataChanged', { detail: { email } }));
  }
  if (broadcast) {
    const channel = getSyncChannel();
    if (channel) {
      try {
        channel.postMessage({ type: 'data-changed', email });
      } catch {
        // ignore closed channel errors
      }
    }
  }
}

export function invalidateUserCache(email) {
  if (!email) return;
  memoryCache.delete(getStorageKey(email));
}

export function subscribeCrossTabDataSync(onChange) {
  const channel = getSyncChannel();
  if (!channel) return () => {};
  const handler = (event) => {
    if (event?.data?.type === 'data-changed' && event.data.email) {
      // Evict stale memory cache entry so the next read pulls fresh state
      invalidateUserCache(event.data.email);
      onChange(event.data.email);
    }
  };
  channel.addEventListener('message', handler);
  return () => channel.removeEventListener('message', handler);
}

export function getStorageKey(email) {
  const cleanEmail = (email || 'anonymous').toLowerCase().trim();
  return `${STORAGE_PREFIX}${cleanEmail}`;
}

export function getDefaultUserData(email, name = 'User') {
  return {
    user: {
      email,
      name,
      createdAt: new Date().toISOString()
    },
    events: [],
    moods: [],
    goals: [],
    notes: [],
    media: [],
    habits: [],
    calendarFeeds: [],
    settings: {
      theme: 'dark',
      defaultCalendarView: 'month',
      solarCity: 'stockholm',
      energyCapacity: 4,
      reminderHours: {
        morning: 6,
        afternoon: 12,
        evening: 18
      },
      browserNotifications: false
    }
  };
}

const VALID_SECTIONS = new Set(['Work', 'Health', 'Activities', 'Hobbies', 'Production']);
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;

function stripDangerousKeys(value, depth = 0) {
  if (depth > 8 || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item, depth + 1));
  }
  const clean = {};
  for (const key of Object.keys(value)) {
    if (DANGEROUS_KEYS.has(key)) continue;
    clean[key] = stripDangerousKeys(value[key], depth + 1);
  }
  return clean;
}

export function isSafeImageDataUrl(url) {
  return typeof url === 'string' && SAFE_IMAGE_DATA_URL_RE.test(url.trim());
}

export function isSafeHttpUrl(url) {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeFilename(name, fallback = 'user') {
  const cleaned = String(name || fallback).replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}

function generateItemId(prefix) {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') {
    return `${prefix}-${c.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

function normalizeSection(section) {
  if (!section) return 'Work';
  if (section === 'Socialize') return 'Activities';
  return VALID_SECTIONS.has(section) ? section : 'Activities';
}

function normalizeUserData(data) {
  if (!data || typeof data !== 'object') return data;
  let changed = false;
  const normalizeCollection = (items) => {
    if (!Array.isArray(items)) return items;
    return items.map((item) => {
      if (item && item.section && !VALID_SECTIONS.has(item.section)) {
        changed = true;
        return { ...item, section: normalizeSection(item.section) };
      }
      return item;
    });
  };

  const normalizeMoods = (moods) => {
    if (!Array.isArray(moods)) return moods;
    const byKey = new Map();
    moods.forEach((m) => {
      if (!m) return;
      const key = `${m.date || ''}_${m.slot || ''}`;
      if (byKey.has(key)) {
        changed = true;
      }
      byKey.set(key, m);
    });
    return Array.from(byKey.values());
  };

  const events = normalizeCollection(data.events);
  const moods = normalizeMoods(data.moods);
  const goals = normalizeCollection(data.goals);
  const notes = normalizeCollection(data.notes);
  const media = normalizeCollection(data.media);

  if (!changed) return data;
  return { ...data, events, moods, goals, notes, media };
}

/**
 * Load all data for a specific user email (checks memory cache first, then localStorage).
 */
export function getUserData(email) {
  if (!email) return null;
  const key = getStorageKey(email);

  if (memoryCache.has(key)) {
    return memoryCache.get(key);
  }

  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(key);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    const normalized = normalizeUserData(parsed);
    memoryCache.set(key, normalized);
    if (normalized !== parsed) {
      try {
        localStorage.setItem(key, JSON.stringify(normalized));
      } catch {
        // Ignore quota errors on mirror write; IndexedDB holds full copy
      }
      idbSet(key, normalized);
    }
    return normalized;
  } catch (err) {
    console.error(`Error parsing storage key ${key}:`, err);
    return null;
  }
}

/**
 * Hydrate user data from IndexedDB.
 * - If IndexedDB has data, updates memory cache and notifies listeners when newer/missing locally.
 * - If only localStorage has data, transparently migrates it into IndexedDB.
 */
export async function hydrateUserData(email) {
  if (!email || !isIndexedDBAvailable()) {
    return getUserData(email);
  }

  const key = getStorageKey(email);
  const idbData = await idbGet(key);

  if (idbData && typeof idbData === 'object') {
    const normalized = normalizeUserData(idbData);
    const localData = memoryCache.get(key) || null;
    const localUpdated = Date.parse(localData?._meta?.updatedAt || localData?.user?.updatedAt || 0) || 0;
    const idbUpdated = Date.parse(normalized?._meta?.updatedAt || normalized?.user?.updatedAt || 0) || 0;

    if (!localData || idbUpdated > localUpdated) {
      memoryCache.set(key, normalized);
      dispatchDataChanged(email, false);
      return normalized;
    }
    // Local copy is newer; sync it back to IndexedDB
    await idbSet(key, localData);
    return localData;
  }

  // Migrate existing localStorage record into IndexedDB
  const existing = getUserData(email);
  if (existing) {
    await idbSet(key, existing);
  }
  return existing;
}

/**
 * Clear a user's stored data from memory cache, localStorage, and IndexedDB.
 */
export function deleteUserData(email) {
  if (!email) return;
  const key = getStorageKey(email);
  memoryCache.delete(key);
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(key);
  }
  idbDelete(key);
}

/**
 * Save all data for a specific user email.
 * Always writes to the in-memory cache and IndexedDB (large quota), and mirrors to
 * localStorage best-effort so reloads remain instant and compatible with legacy tools.
 */
export function saveUserData(email, data) {
  if (!email) return;
  const key = getStorageKey(email);
  const stamped = {
    ...data,
    _meta: {
      ...(data?._meta || {}),
      updatedAt: new Date().toISOString(),
    },
  };

  const hadPreviousCache = memoryCache.has(key);
  const previousCache = memoryCache.get(key);
  memoryCache.set(key, stamped);

  // Mirror to localStorage for fast synchronous boot
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(key, JSON.stringify(stamped));
    } catch (err) {
      if (isIndexedDBAvailable() && (err?.name === 'QuotaExceededError' || err?.code === 22)) {
        // IndexedDB holds the full dataset, so don't fail the user's save
        console.warn(`localStorage quota exceeded for ${key}; stored safely in IndexedDB.`);
      } else {
        if (hadPreviousCache) memoryCache.set(key, previousCache);
        else memoryCache.delete(key);
        console.error(`Error writing to localStorage for ${key}:`, err);
        throw err;
      }
    }
  }

  // Persist asynchronously to IndexedDB (primary large-capacity store)
  if (isIndexedDBAvailable()) {
    Promise.resolve(idbSet(key, stamped)).catch(() => {
      // Errors and QuotaExceededError are handled and surfaced inside idbSet
    });
  }

  dispatchDataChanged(email, true);
}

/**
 * Initialize or get user data
 */
export function ensureUserData(email, isDemo = false, name = '') {
  let existing = getUserData(email);
  if (!existing) {
    existing = isDemo ? generateDemoData(email) : getDefaultUserData(email, name || email.split('@')[0]);
    saveUserData(email, existing);
  }
  return existing;
}

/**
 * Generic CRUD: Add item to a collection ('events', 'moods', 'goals', 'notes', 'media')
 */
export function createItem(email, collection, item) {
  const data = getUserData(email) || getDefaultUserData(email);
  const existing = Array.isArray(data[collection]) ? data[collection] : [];

  const newItem = {
    ...item,
    id: item.id || generateItemId(collection.slice(0, 3)),
    createdAt: item.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const nextData = {
    ...data,
    [collection]: [...existing, newItem],
  };
  saveUserData(email, nextData);
  return newItem;
}

/**
 * Generic CRUD: Update item in a collection
 */
export function updateItem(email, collection, id, updates) {
  const data = getUserData(email);
  if (!data || !Array.isArray(data[collection])) return null;

  const index = data[collection].findIndex(i => i.id === id);
  if (index === -1) return null;

  const updatedItem = {
    ...data[collection][index],
    ...updates,
    updatedAt: new Date().toISOString()
  };

  const nextCollection = data[collection].slice();
  nextCollection[index] = updatedItem;
  saveUserData(email, { ...data, [collection]: nextCollection });
  return updatedItem;
}

/**
 * Upsert a mood check-in uniquely keyed by (date, slot).
 * If existingId is provided and its (date, slot) changed, updates that item and removes any conflicting duplicate.
 */
export function upsertMoodEntry(email, payload, existingId = null) {
  const data = getUserData(email) || getDefaultUserData(email);
  const currentMoods = Array.isArray(data.moods) ? data.moods : [];

  const nowIso = new Date().toISOString();
  const conflictIndex = currentMoods.findIndex(
    (m) => m.date === payload.date && m.slot === payload.slot && m.id !== existingId
  );

  if (existingId) {
    const existingIndex = currentMoods.findIndex((m) => m.id === existingId);
    if (existingIndex !== -1) {
      const updated = {
        ...currentMoods[existingIndex],
        ...payload,
        updatedAt: nowIso
      };
      let nextMoods = currentMoods.slice();
      nextMoods[existingIndex] = updated;
      if (conflictIndex !== -1) {
        nextMoods = nextMoods.filter(
          (m) => !(m.date === payload.date && m.slot === payload.slot && m.id !== existingId)
        );
      }
      saveUserData(email, { ...data, moods: nextMoods });
      return updated;
    }
  }

  if (conflictIndex !== -1) {
    const updated = {
      ...currentMoods[conflictIndex],
      ...payload,
      updatedAt: nowIso
    };
    const nextMoods = currentMoods.slice();
    nextMoods[conflictIndex] = updated;
    saveUserData(email, { ...data, moods: nextMoods });
    return updated;
  }

  const newItem = {
    ...payload,
    id: `mood-${payload.date}-${payload.slot}-${Date.now()}`,
    createdAt: nowIso,
    updatedAt: nowIso
  };
  saveUserData(email, { ...data, moods: [...currentMoods, newItem] });
  return newItem;
}

/**
 * Generic CRUD: Delete item from collection
 */
export function deleteItem(email, collection, id) {
  const data = getUserData(email);
  if (!data || !Array.isArray(data[collection])) return false;

  const nextCollection = data[collection].filter(i => i.id !== id);
  if (nextCollection.length !== data[collection].length) {
    saveUserData(email, { ...data, [collection]: nextCollection });
    return true;
  }
  return false;
}

/**
 * Export data to JSON string or download file
 */
export function exportUserData(email) {
  const data = getUserData(email);
  if (!data) return null;

  const exportPayload = {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    ...data,
  };
  const jsonStr = JSON.stringify(exportPayload, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `loom_${sanitizeFilename(email)}_backup_${getLocalTodayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}

/**
 * Import data from parsed JSON object
 */
export function importUserData(email, incomingData) {
  if (!incomingData || typeof incomingData !== 'object' || Array.isArray(incomingData)) {
    throw new Error('Invalid backup file format');
  }

  const clean = stripDangerousKeys(incomingData);
  if (
    clean.schemaVersion !== undefined &&
    (!Number.isInteger(clean.schemaVersion) || clean.schemaVersion < 1 || clean.schemaVersion > 2)
  ) {
    throw new Error('Unsupported backup schema version');
  }

  const rawMedia = Array.isArray(clean.media) ? clean.media : [];
  const safeMedia = rawMedia.filter((m) => {
    if (!m || typeof m !== 'object') return false;
    if (m.dataUrl && !isSafeImageDataUrl(m.dataUrl)) return false;
    if (m.thumbnailUrl && !isSafeImageDataUrl(m.thumbnailUrl)) return false;
    return true;
  });

  const rawFeeds = Array.isArray(clean.calendarFeeds) ? clean.calendarFeeds : [];
  const safeFeeds = rawFeeds.filter((f) => f && typeof f === 'object' && isSafeHttpUrl(f.url));

  // Ensure collections exist and strip unsafe keys/URLs
  const sanitized = {
    user: {
      email,
      name: typeof clean.user?.name === 'string' && clean.user.name.trim()
        ? clean.user.name.trim().slice(0, 100)
        : email.split('@')[0],
      updatedAt: new Date().toISOString()
    },
    events: Array.isArray(clean.events) ? clean.events.filter((e) => e && typeof e === 'object') : [],
    moods: Array.isArray(clean.moods) ? clean.moods.filter((m) => m && typeof m === 'object') : [],
    goals: Array.isArray(clean.goals) ? clean.goals.filter((g) => g && typeof g === 'object') : [],
    notes: Array.isArray(clean.notes) ? clean.notes.filter((n) => n && typeof n === 'object') : [],
    media: safeMedia,
    habits: Array.isArray(clean.habits) ? clean.habits.filter((h) => h && typeof h === 'object') : [],
    calendarFeeds: safeFeeds,
    settings: clean.settings && typeof clean.settings === 'object' && !Array.isArray(clean.settings)
      ? clean.settings
      : {
          theme: 'dark',
          defaultCalendarView: 'month',
          solarCity: 'stockholm',
          energyCapacity: 4,
          reminderHours: { morning: 6, afternoon: 12, evening: 18 },
          browserNotifications: false
        }
  };

  const normalized = normalizeUserData(sanitized);
  saveUserData(email, normalized);
  return normalized;
}

/**
 * Reset user data (e.g. for demo mode reset)
 */
export function resetToDemo(email) {
  const demoData = generateDemoData(email);
  saveUserData(email, demoData);
  return demoData;
}

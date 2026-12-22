/**
 * Storage Service
 * Implements strict per-user data isolation via localStorage["organizerData_<email>"].
 * Provides simple CRUD functions and export/import capabilities.
 */

import { generateDemoData } from '../data/demoData.js';
import { getLocalTodayStr } from '../utils/formatters.js';

export const STORAGE_PREFIX = 'organizerData_';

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
      defaultCalendarView: 'month'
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
 * Load all data for a specific user email
 */
export function getUserData(email) {
  if (!email) return null;
  const key = getStorageKey(email);
  const raw = localStorage.getItem(key);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    const normalized = normalizeUserData(parsed);
    if (normalized !== parsed) {
      localStorage.setItem(key, JSON.stringify(normalized));
    }
    return normalized;
  } catch (err) {
    console.error(`Error parsing storage key ${key}:`, err);
    return null;
  }
}

/**
 * Save all data for a specific user email
 */
export function saveUserData(email, data) {
  if (!email) return;
  const key = getStorageKey(email);
  try {
    localStorage.setItem(key, JSON.stringify(data));
    // Dispatch custom event so listeners update reactively
    window.dispatchEvent(new CustomEvent('organizerDataChanged', { detail: { email } }));
  } catch (err) {
    console.error(`Error writing to localStorage for ${key}:`, err);
    throw err;
  }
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
  if (!data[collection]) {
    data[collection] = [];
  }

  const newItem = {
    ...item,
    id: item.id || generateItemId(collection.slice(0, 3)),
    createdAt: item.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  data[collection].push(newItem);
  saveUserData(email, data);
  return newItem;
}

/**
 * Generic CRUD: Update item in a collection
 */
export function updateItem(email, collection, id, updates) {
  const data = getUserData(email);
  if (!data || !data[collection]) return null;

  const index = data[collection].findIndex(i => i.id === id);
  if (index === -1) return null;

  const updatedItem = {
    ...data[collection][index],
    ...updates,
    updatedAt: new Date().toISOString()
  };

  data[collection][index] = updatedItem;
  saveUserData(email, data);
  return updatedItem;
}

/**
 * Upsert a mood check-in uniquely keyed by (date, slot).
 * If existingId is provided and its (date, slot) changed, updates that item and removes any conflicting duplicate.
 */
export function upsertMoodEntry(email, payload, existingId = null) {
  const data = getUserData(email) || getDefaultUserData(email);
  if (!Array.isArray(data.moods)) {
    data.moods = [];
  }

  const nowIso = new Date().toISOString();
  const conflictIndex = data.moods.findIndex(
    (m) => m.date === payload.date && m.slot === payload.slot && m.id !== existingId
  );

  if (existingId) {
    const existingIndex = data.moods.findIndex((m) => m.id === existingId);
    if (existingIndex !== -1) {
      const updated = {
        ...data.moods[existingIndex],
        ...payload,
        updatedAt: nowIso
      };
      data.moods[existingIndex] = updated;
      if (conflictIndex !== -1) {
        data.moods = data.moods.filter(
          (m) => !(m.date === payload.date && m.slot === payload.slot && m.id !== existingId)
        );
      }
      saveUserData(email, data);
      return updated;
    }
  }

  if (conflictIndex !== -1) {
    const updated = {
      ...data.moods[conflictIndex],
      ...payload,
      updatedAt: nowIso
    };
    data.moods[conflictIndex] = updated;
    saveUserData(email, data);
    return updated;
  }

  const newItem = {
    ...payload,
    id: `mood-${payload.date}-${payload.slot}-${Date.now()}`,
    createdAt: nowIso,
    updatedAt: nowIso
  };
  data.moods.push(newItem);
  saveUserData(email, data);
  return newItem;
}

/**
 * Generic CRUD: Delete item from collection
 */
export function deleteItem(email, collection, id) {
  const data = getUserData(email);
  if (!data || !data[collection]) return false;

  const beforeCount = data[collection].length;
  data[collection] = data[collection].filter(i => i.id !== id);
  if (data[collection].length !== beforeCount) {
    saveUserData(email, data);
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

  const jsonStr = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `calendar_organizer_${sanitizeFilename(email)}_backup_${getLocalTodayStr()}.json`;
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
    settings: clean.settings && typeof clean.settings === 'object'
      ? clean.settings
      : { theme: 'dark', defaultCalendarView: 'month' }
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

/**
 * Lightweight zero-dependency IndexedDB key-value store for Loom.
 * Removes the ~5-10 MB localStorage ceiling for photos, history, AI config, and backups.
 * Transparently checks legacy `lifeatlas_db` on read when migrating from older versions.
 * Gracefully degrades to no-op when IndexedDB is unavailable (e.g., SSR, tests, private mode).
 */

const DB_NAME = 'loom_db';
const LEGACY_DB_NAME = 'lifeatlas_db';
const DB_VERSION = 1;
const STORE_NAME = 'user_data';

/** @type {Promise<IDBDatabase | null> | null} */
let dbPromise = null;

export const STORAGE_QUOTA_EVENT = 'loomStorageQuotaExceeded';

export function isQuotaExceededError(err) {
  if (!err || typeof err !== 'object') return false;
  return (
    err.name === 'QuotaExceededError' ||
    err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22 ||
    err.code === 1014
  );
}

function notifyQuotaExceeded() {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(STORAGE_QUOTA_EVENT));
  }
}

export function isIndexedDBAvailable() {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openDB() {
  if (!isIndexedDBAvailable()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        dbPromise = null;
        resolve(null);
      };

      request.onblocked = () => {
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

async function readFromLegacyDB(key) {
  if (!isIndexedDBAvailable()) return null;
  // Avoid creating an empty legacy DB when `indexedDB.databases()` confirms it doesn't exist
  if (typeof indexedDB.databases === 'function') {
    try {
      const list = await indexedDB.databases();
      if (!list.some((d) => d.name === LEGACY_DB_NAME)) return null;
    } catch {
      return null;
    }
  } else {
    return null;
  }

  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(LEGACY_DB_NAME, DB_VERSION);
      request.onsuccess = () => {
        const db = request.result;
        try {
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.close();
            resolve(null);
            return;
          }
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(key);
          req.onsuccess = () => {
            const val = req.result ?? null;
            db.close();
            resolve(val);
          };
          req.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          db.close();
          resolve(null);
        }
      };
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbGet(key) {
  const db = await openDB();
  if (!db) return null;

  const current = await new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  if (current !== null) return current;

  // Seamless one-time migration from legacy LifeAtlas database
  const legacy = await readFromLegacyDB(key);
  if (legacy !== null) {
    await idbSet(key, legacy);
    return legacy;
  }
  return null;
}

export async function idbSet(key, value) {
  const db = await openDB();
  if (!db) return false;

  return new Promise((resolve) => {
    let settled = false;
    /** @param {boolean} ok @param {unknown} [err] */
    const finish = (ok, err = null) => {
      if (settled) return;
      settled = true;
      if (!ok && isQuotaExceededError(err)) {
        notifyQuotaExceeded();
      }
      resolve(ok);
    };

    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, key);
      // Wait for transaction completion so iOS Safari quota aborts are caught reliably
      tx.oncomplete = () => finish(true);
      req.onerror = () => finish(false, req.error);
      tx.onerror = () => finish(false, tx.error);
      tx.onabort = () => finish(false, tx.error || req.error);
    } catch (err) {
      finish(false, err);
    }
  });
}

export async function idbDelete(key) {
  const db = await openDB();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

/**
 * Estimates browser storage quota & usage via StorageManager API.
 */
export async function getStorageEstimate() {
  if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
    try {
      const { usage = 0, quota = 0 } = await navigator.storage.estimate();
      return {
        supported: true,
        usageBytes: usage,
        quotaBytes: quota,
        percentUsed: quota > 0 ? Math.min(100, Number(((usage / quota) * 100).toFixed(2))) : 0,
      };
    } catch {
      // fall through
    }
  }
  return { supported: false, usageBytes: 0, quotaBytes: 0, percentUsed: 0 };
}

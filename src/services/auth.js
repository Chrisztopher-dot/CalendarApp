/**
 * Authentication Service
 * Manages user accounts, sessions, and Demo Mode in localStorage.
 *
 * Security measures:
 * - Salted PBKDF2-SHA256 (310,000 iterations, OWASP recommendation) with random
 *   16-byte salt per user and constant-time hash comparison.
 * - Automatic transparent migration of legacy hashes (Base64 or lower iteration
 *   counts) on next successful login.
 * - Client-side login rate limiting with progressive lockout.
 * - Cryptographically random IDs via Web Crypto API.
 * - Generic authentication error messages to reduce account enumeration.
 *
 * NOTE: Because all data lives in client-side localStorage, this is intended for
 * single-device / personal / demo use. For a public multi-user deployment, move
 * auth and data storage to a backend with server-side Argon2id/bcrypt, HTTP-only
 * session cookies, server-side rate limiting, and verified email reset tokens.
 */

import { ensureUserData, resetToDemo, deleteUserData } from './storage.js';
import { idbDelete } from './idbStorage.js';
import { AI_CONFIG_IDB_KEY } from './aiAssistant.js';

const SESSION_KEY = 'organizer_active_user';
const USERS_REGISTRY_KEY = 'organizer_users_registry';
const RATE_LIMIT_KEY = 'organizer_auth_attempts';
const HASH_PREFIX = 'pbkdf2_sha256';
const PBKDF2_ITERATIONS = 310000;
const MIN_LEGACY_ITERATIONS = 10000;
const MAX_ITERATIONS = 1000000;
export const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 256;

const MAX_FAILED_ATTEMPTS = 5;
const BASE_LOCKOUT_MS = 30 * 1000; // 30 seconds, doubles per extra lockout window
const MAX_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes cap
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export const DEMO_USER = {
  email: 'demo@organizer.app',
  name: 'Demo Explorer',
  isDemo: true
};

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  if (typeof hex !== 'string' || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    throw new Error('Invalid hex string');
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

function timingSafeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getCrypto() {
  const c = globalThis.crypto;
  if (!c || !c.subtle) {
    throw new Error('Secure Web Crypto API is not available in this environment.');
  }
  return c;
}

function generateSecureId(prefix = 'user') {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') {
    return `${prefix}-${c.randomUUID()}`;
  }
  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') {
    c.getRandomValues(bytes);
    return `${prefix}-${bytesToHex(bytes)}`;
  }
  return `${prefix}-${Date.now()}`;
}

function loadAttemptMap() {
  try {
    const raw = localStorage.getItem(RATE_LIMIT_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function saveAttemptMap(map) {
  try {
    localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(map));
  } catch {
    // ignore storage failures for rate limit bookkeeping
  }
}

function checkRateLimit(email) {
  const map = loadAttemptMap();
  const entry = map[email];
  if (!entry || !entry.lockedUntil) return;
  const remainingMs = entry.lockedUntil - Date.now();
  if (remainingMs > 0) {
    const secs = Math.ceil(remainingMs / 1000);
    throw new Error(`Too many failed attempts. Please wait ${secs}s before trying again.`);
  }
}

function recordFailedAttempt(email) {
  const map = loadAttemptMap();
  const current = map[email] || { count: 0, lockouts: 0, lockedUntil: 0 };
  const nextCount = (current.count || 0) + 1;
  if (nextCount >= MAX_FAILED_ATTEMPTS) {
    const nextLockouts = (current.lockouts || 0) + 1;
    const duration = Math.min(MAX_LOCKOUT_MS, BASE_LOCKOUT_MS * (2 ** (nextLockouts - 1)));
    map[email] = {
      count: 0,
      lockouts: nextLockouts,
      lockedUntil: Date.now() + duration
    };
  } else {
    map[email] = { ...current, count: nextCount };
  }
  saveAttemptMap(map);
}

function clearFailedAttempts(email) {
  const map = loadAttemptMap();
  if (email in map) {
    delete map[email];
    saveAttemptMap(map);
  }
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`Password must be at most ${MAX_PASSWORD_LENGTH} characters long.`);
  }
}

async function derivePBKDF2Hex(password, saltBytes, iterations = PBKDF2_ITERATIONS) {
  const c = getCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await c.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derivedBits = await c.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256'
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

/**
 * Hash a password with a fresh random 16-byte salt using PBKDF2-SHA256.
 * Format: pbkdf2_sha256$<iterations>$<saltHex>$<hashHex>
 */
export async function hashPassword(password) {
  const c = getCrypto();
  const saltBytes = new Uint8Array(16);
  c.getRandomValues(saltBytes);
  const hashHex = await derivePBKDF2Hex(password, saltBytes, PBKDF2_ITERATIONS);
  return `${HASH_PREFIX}$${PBKDF2_ITERATIONS}$${bytesToHex(saltBytes)}$${hashHex}`;
}

function isModernHash(storedHash) {
  return typeof storedHash === 'string' && storedHash.startsWith(`${HASH_PREFIX}$`);
}

function encodeLegacyBase64(password) {
  const bytes = new TextEncoder().encode(password);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

/**
 * Verify a password against either a modern salted PBKDF2-SHA256 hash or a
 * legacy Base64 entry. Returns `{ valid, needsUpgrade }`.
 */
export async function verifyPassword(storedHash, password) {
  if (!storedHash || typeof password !== 'string') {
    return { valid: false, needsUpgrade: false };
  }

  if (isModernHash(storedHash)) {
    const parts = storedHash.split('$');
    if (parts.length !== 4) return { valid: false, needsUpgrade: false };
    const iterations = parseInt(parts[1], 10);
    const saltHex = parts[2];
    const expectedHex = parts[3];
    if (
      !Number.isInteger(iterations) ||
      iterations < MIN_LEGACY_ITERATIONS ||
      iterations > MAX_ITERATIONS ||
      !saltHex ||
      !expectedHex
    ) {
      return { valid: false, needsUpgrade: false };
    }
    try {
      const derivedHex = await derivePBKDF2Hex(password, hexToBytes(saltHex), iterations);
      const valid = timingSafeEqualHex(derivedHex, expectedHex);
      return { valid, needsUpgrade: valid && iterations < PBKDF2_ITERATIONS };
    } catch {
      return { valid: false, needsUpgrade: false };
    }
  }

  // Legacy Base64 fallback (migrated on successful login)
  if (storedHash === encodeLegacyBase64(password)) {
    return { valid: true, needsUpgrade: true };
  }
  try {
    if (storedHash === btoa(password)) {
      return { valid: true, needsUpgrade: true };
    }
  } catch {
    // ignore btoa failures for non-Latin1 input
  }
  return { valid: false, needsUpgrade: false };
}

export function getRegisteredUsers() {
  try {
    const raw = localStorage.getItem(USERS_REGISTRY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getCurrentUser() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session || typeof session !== 'object' || typeof session.email !== 'string' || !session.email.trim()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    if (session.sessionCreatedAt && Date.now() - Number(session.sessionCreatedAt) > SESSION_MAX_AGE_MS) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return {
      email: session.email,
      name: typeof session.name === 'string' ? session.name : session.email.split('@')[0],
      isDemo: Boolean(session.isDemo),
      sessionCreatedAt: session.sessionCreatedAt || null
    };
  } catch {
    return null;
  }
}

export function setCurrentUser(user) {
  if (!user) {
    localStorage.removeItem(SESSION_KEY);
  } else {
    const sessionPayload = {
      email: user.email,
      name: user.name,
      isDemo: Boolean(user.isDemo),
      sessionCreatedAt: Date.now()
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionPayload));
  }
  window.dispatchEvent(new CustomEvent('organizerAuthChanged', { detail: { user } }));
}

/**
 * Register a new user with a salted PBKDF2-SHA256 password hash.
 */
export async function registerUser(name, email, password) {
  const cleanEmail = (email || '').toLowerCase().trim();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please provide a valid email address.');
  }
  validatePassword(password);

  if (cleanEmail === DEMO_USER.email.toLowerCase()) {
    throw new Error('This email is reserved for Demo Mode. Use the Demo Mode button above.');
  }

  const users = getRegisteredUsers();
  if (users.find((u) => u.email === cleanEmail)) {
    throw new Error('An account with this email already exists. Please log in.');
  }

  const passwordHash = await hashPassword(password);
  const newUser = {
    id: generateSecureId('user'),
    name: (name || '').trim().slice(0, 100) || cleanEmail.split('@')[0],
    email: cleanEmail,
    passwordHash,
    createdAt: new Date().toISOString()
  };

  users.push(newUser);
  localStorage.setItem(USERS_REGISTRY_KEY, JSON.stringify(users));

  const userSession = {
    email: newUser.email,
    name: newUser.name,
    isDemo: false
  };
  ensureUserData(newUser.email, false, newUser.name);
  setCurrentUser(userSession);
  return userSession;
}

/**
 * Log in an existing user and transparently upgrade legacy hashes.
 */
export async function loginUser(email, password) {
  const cleanEmail = (email || '').toLowerCase().trim();
  if (cleanEmail === DEMO_USER.email.toLowerCase()) {
    return loginAsDemo();
  }

  checkRateLimit(cleanEmail);

  const users = getRegisteredUsers();
  const index = users.findIndex((u) => u.email === cleanEmail);
  const found = index >= 0 ? users[index] : null;

  if (!found) {
    recordFailedAttempt(cleanEmail);
    throw new Error('Invalid email or password.');
  }

  const { valid, needsUpgrade } = await verifyPassword(found.passwordHash, password);
  if (!valid) {
    recordFailedAttempt(cleanEmail);
    throw new Error('Invalid email or password.');
  }

  clearFailedAttempts(cleanEmail);

  if (needsUpgrade) {
    users[index].passwordHash = await hashPassword(password);
    users[index].updatedAt = new Date().toISOString();
    localStorage.setItem(USERS_REGISTRY_KEY, JSON.stringify(users));
  }

  const userSession = {
    email: found.email,
    name: found.name,
    isDemo: false
  };
  ensureUserData(found.email, false, found.name);
  setCurrentUser(userSession);
  return userSession;
}

/**
 * One-click Demo Mode login
 */
export function loginAsDemo() {
  ensureUserData(DEMO_USER.email, true, DEMO_USER.name);
  setCurrentUser(DEMO_USER);
  return DEMO_USER;
}

/**
 * Reset Demo Data to initial state
 */
export function resetDemoData() {
  resetToDemo(DEMO_USER.email);
  window.dispatchEvent(new CustomEvent('organizerDataChanged', { detail: { email: DEMO_USER.email } }));
}

/**
 * Log out
 */
export function logoutUser() {
  setCurrentUser(null);
}

/**
 * Check if an account exists for the given email
 */
export function checkUserExists(email) {
  const cleanEmail = (email || '').toLowerCase().trim();
  if (!cleanEmail) return false;
  if (cleanEmail === DEMO_USER.email.toLowerCase()) return true;
  const users = getRegisteredUsers();
  return !!users.find((u) => u.email === cleanEmail);
}

/**
 * Reset password for a registered account (re-hashed with a fresh random salt).
 */
export async function resetUserPassword(email, newPassword) {
  const cleanEmail = (email || '').toLowerCase().trim();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please provide a valid email address.');
  }
  validatePassword(newPassword);

  if (cleanEmail === DEMO_USER.email.toLowerCase()) {
    return true;
  }

  const users = getRegisteredUsers();
  const index = users.findIndex((u) => u.email === cleanEmail);
  if (index === -1) {
    throw new Error('No user found with this email. Please verify the email address.');
  }

  users[index].passwordHash = await hashPassword(newPassword);
  users[index].updatedAt = new Date().toISOString();
  localStorage.setItem(USERS_REGISTRY_KEY, JSON.stringify(users));
  clearFailedAttempts(cleanEmail);
  return true;
}

/**
 * Change password for the currently signed-in account after verifying the current password.
 */
export async function changeUserPassword(email, currentPassword, newPassword) {
  const cleanEmail = (email || '').toLowerCase().trim();
  if (!cleanEmail || cleanEmail === DEMO_USER.email.toLowerCase()) {
    throw new Error('Password cannot be changed for Demo Mode.');
  }

  checkRateLimit(cleanEmail);
  validatePassword(newPassword);

  if (currentPassword === newPassword) {
    throw new Error('New password must be different from your current password.');
  }

  const users = getRegisteredUsers();
  const index = users.findIndex((u) => u.email === cleanEmail);
  if (index === -1) {
    throw new Error('Account not found.');
  }

  const { valid } = await verifyPassword(users[index].passwordHash, currentPassword);
  if (!valid) {
    recordFailedAttempt(cleanEmail);
    throw new Error('Current password is incorrect.');
  }

  clearFailedAttempts(cleanEmail);
  users[index].passwordHash = await hashPassword(newPassword);
  users[index].updatedAt = new Date().toISOString();
  localStorage.setItem(USERS_REGISTRY_KEY, JSON.stringify(users));
  return true;
}

/**
 * Permanently delete a local user account and all of its stored data after verifying password.
 */
export async function deleteUserAccount(email, currentPassword) {
  const cleanEmail = (email || '').toLowerCase().trim();
  if (!cleanEmail || cleanEmail === DEMO_USER.email.toLowerCase()) {
    throw new Error('Demo Mode account cannot be deleted.');
  }

  checkRateLimit(cleanEmail);

  const users = getRegisteredUsers();
  const index = users.findIndex((u) => u.email === cleanEmail);
  if (index === -1) {
    throw new Error('Account not found.');
  }

  const { valid } = await verifyPassword(users[index].passwordHash, currentPassword);
  if (!valid) {
    recordFailedAttempt(cleanEmail);
    throw new Error('Incorrect password. Account was not deleted.');
  }

  clearFailedAttempts(cleanEmail);
  users.splice(index, 1);
  localStorage.setItem(USERS_REGISTRY_KEY, JSON.stringify(users));
  deleteUserData(cleanEmail);
  await idbDelete(AI_CONFIG_IDB_KEY).catch(() => {});
  setCurrentUser(null);
  return true;
}

/**
 * Authentication Service
 * Manages user accounts, sessions, and Demo Mode in localStorage.
 *
 * Uses the Web Crypto API (salted PBKDF2-SHA256, 100,000 iterations, random
 * 16-byte salt per user, constant-time comparison) to protect stored passwords.
 * Legacy Base64 entries are automatically migrated to salted PBKDF2-SHA256 on
 * next successful login.
 *
 * NOTE: Because all data lives in client-side localStorage, this is still
 * intended for single-device / demo use. For a public multi-user deployment,
 * move auth and data storage to a backend with server-side Argon2id/bcrypt,
 * HTTP-only session cookies, rate limiting, and verified email reset tokens.
 */

import { ensureUserData, resetToDemo } from './storage.js';

const SESSION_KEY = 'organizer_active_user';
const USERS_REGISTRY_KEY = 'organizer_users_registry';
const HASH_PREFIX = 'pbkdf2_sha256';
const PBKDF2_ITERATIONS = 100000;
const MIN_PASSWORD_LENGTH = 8;

export const DEMO_USER = {
  email: 'demo@organizer.app',
  name: 'Demo Explorer',
  isDemo: true
};

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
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
    if (!iterations || !saltHex || !expectedHex) {
      return { valid: false, needsUpgrade: false };
    }
    const derivedHex = await derivePBKDF2Hex(password, hexToBytes(saltHex), iterations);
    const valid = timingSafeEqualHex(derivedHex, expectedHex);
    return { valid, needsUpgrade: valid && iterations < PBKDF2_ITERATIONS };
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
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function getCurrentUser() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCurrentUser(user) {
  if (!user) {
    localStorage.removeItem(SESSION_KEY);
  } else {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  }
  window.dispatchEvent(new CustomEvent('organizerAuthChanged', { detail: { user } }));
}

/**
 * Register a new user with a salted PBKDF2-SHA256 password hash.
 */
export async function registerUser(name, email, password) {
  const cleanEmail = email.toLowerCase().trim();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Please provide a valid email address.');
  }
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
  }

  if (cleanEmail === DEMO_USER.email.toLowerCase()) {
    throw new Error('This email is reserved for Demo Mode. Use the Demo Mode button above.');
  }

  const users = getRegisteredUsers();
  if (users.find((u) => u.email === cleanEmail)) {
    throw new Error('An account with this email already exists. Please log in.');
  }

  const passwordHash = await hashPassword(password);
  const newUser = {
    id: `user-${Date.now()}`,
    name: name.trim() || cleanEmail.split('@')[0],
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
  const cleanEmail = email.toLowerCase().trim();
  if (cleanEmail === DEMO_USER.email.toLowerCase()) {
    return loginAsDemo();
  }
  const users = getRegisteredUsers();
  const index = users.findIndex((u) => u.email === cleanEmail);
  const found = index >= 0 ? users[index] : null;

  if (!found) {
    throw new Error('No user found with this email. Please sign up or try Demo Mode.');
  }

  const { valid, needsUpgrade } = await verifyPassword(found.passwordHash, password);
  if (!valid) {
    throw new Error('Incorrect password. Please try again.');
  }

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
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Please provide a valid email address.');
  }
  if (!newPassword || newPassword.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
  }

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
  return true;
}

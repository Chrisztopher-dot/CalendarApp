/**
 * Passphrase-based AES-GCM-256 backup encryption using Web Crypto API.
 */

export const BACKUP_SCHEMA_VERSION = 2;
const DEFAULT_ITERATIONS = 310000;
const MIN_ITERATIONS = 100000;
const MAX_ITERATIONS = 1000000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

export const MIN_BACKUP_PASSPHRASE_LENGTH = 8;

function bytesToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  if (typeof b64 !== 'string' || !b64) {
    throw new Error('Invalid base64 value in encrypted backup.');
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveKey(passphrase, salt, iterations = DEFAULT_ITERATIONS) {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptBackupObject(dataObj, passphrase) {
  if (typeof passphrase !== 'string' || passphrase.length < MIN_BACKUP_PASSPHRASE_LENGTH) {
    throw new Error(`Backup passphrase must be at least ${MIN_BACKUP_PASSPHRASE_LENGTH} characters long.`);
  }
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(passphrase, salt, DEFAULT_ITERATIONS);
  const plaintext = new TextEncoder().encode(JSON.stringify(dataObj));
  const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  return {
    encrypted: true,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    alg: 'AES-GCM-PBKDF2-SHA256',
    iterations: DEFAULT_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

export async function decryptBackupObject(payload, passphrase) {
  if (!payload || !payload.encrypted) return payload;
  if (payload.alg !== 'AES-GCM-PBKDF2-SHA256') {
    throw new Error('Unsupported backup encryption algorithm.');
  }
  if (
    payload.schemaVersion !== undefined &&
    (!Number.isInteger(payload.schemaVersion) || payload.schemaVersion < 1 || payload.schemaVersion > BACKUP_SCHEMA_VERSION)
  ) {
    throw new Error('Unsupported encrypted backup schema version.');
  }

  const rawIterations = Number(payload.iterations);
  const iterations = Number.isInteger(rawIterations) ? rawIterations : DEFAULT_ITERATIONS;
  if (iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
    throw new Error('Invalid key derivation parameters in encrypted backup.');
  }

  const salt = base64ToBytes(payload.salt);
  const iv = base64ToBytes(payload.iv);
  const ciphertext = base64ToBytes(payload.ciphertext);

  if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES || ciphertext.length === 0) {
    throw new Error('Corrupted encrypted backup payload.');
  }

  const key = await deriveKey(passphrase, salt, iterations);
  try {
    const plainBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    const parsed = JSON.parse(new TextDecoder().decode(plainBuffer));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Invalid payload');
    }
    return parsed;
  } catch {
    throw new Error('Unable to decrypt backup — incorrect passphrase or corrupted data.');
  }
}

export const MAX_DECOMPRESSED_BACKUP_BYTES = 50 * 1024 * 1024; // 50 MB safety cap

export function isGzipCompressionSupported() {
  return typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
}

/**
 * Compress a JSON-serializable backup object into a gzip Blob using native CompressionStream.
 */
export async function compressJsonToGzipBlob(dataObj) {
  if (!isGzipCompressionSupported()) {
    throw new Error('Gzip compression is not supported in this browser.');
  }
  const jsonBytes = new TextEncoder().encode(JSON.stringify(dataObj));
  const stream = new Blob([jsonBytes]).stream().pipeThrough(new CompressionStream('gzip'));
  const buffer = await new Response(stream).arrayBuffer();
  return new Blob([buffer], { type: 'application/gzip' });
}

/**
 * Decompress a gzip Blob/ArrayBuffer back to a parsed JSON object with a strict size limit.
 */
export async function decompressGzipBlobToJson(blobOrBuffer, maxBytes = MAX_DECOMPRESSED_BACKUP_BYTES) {
  if (!isGzipCompressionSupported()) {
    throw new Error('Gzip decompression is not supported in this browser.');
  }
  const inputBlob = blobOrBuffer instanceof Blob ? blobOrBuffer : new Blob([blobOrBuffer]);
  const stream = inputBlob.stream().pipeThrough(new DecompressionStream('gzip'));
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error('Decompressed backup exceeds maximum allowed size.');
    }
    chunks.push(value);
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return JSON.parse(new TextDecoder().decode(combined));
}

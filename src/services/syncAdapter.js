/**
 * Provider-agnostic End-to-End Encrypted Cloud Sync Adapter for LifeAtlas.
 *
 * Keeps LifeAtlas zero-knowledge / privacy-first: all user data is encrypted
 * client-side with AES-GCM-256 (PBKDF2-SHA256, 310,000 iterations) before leaving
 * the device. Plug in any remote transport (Supabase, PocketBase, Cloudflare D1/R2)
 * implementing `{ upload(accountId, envelope), download(accountId) }`.
 */

import { encryptBackupObject, decryptBackupObject } from './cryptoBackup.js';

export function createEncryptedSyncAdapter(transport) {
  if (!transport || typeof transport.upload !== 'function' || typeof transport.download !== 'function') {
    throw new Error('Sync transport must implement upload(accountId, envelope) and download(accountId).');
  }

  return {
    /**
     * Encrypts and uploads a snapshot to the remote store.
     */
    async pushSnapshot(accountId, userData, passphrase) {
      if (!accountId) throw new Error('accountId is required.');
      const encrypted = await encryptBackupObject(userData, passphrase);
      const envelope = {
        version: 1,
        updatedAt: new Date().toISOString(),
        payload: encrypted,
      };
      await transport.upload(accountId, envelope);
      return { updatedAt: envelope.updatedAt, byteSize: JSON.stringify(envelope).length };
    },

    /**
     * Downloads and decrypts the latest remote snapshot, or returns null if none exists.
     */
    async pullSnapshot(accountId, passphrase) {
      if (!accountId) throw new Error('accountId is required.');
      const envelope = await transport.download(accountId);
      if (!envelope) return null;
      if (!envelope.payload || !envelope.payload.encrypted) {
        throw new Error('Remote sync envelope is missing encrypted payload.');
      }
      const data = await decryptBackupObject(envelope.payload, passphrase);
      return {
        updatedAt: envelope.updatedAt || null,
        data,
      };
    },
  };
}

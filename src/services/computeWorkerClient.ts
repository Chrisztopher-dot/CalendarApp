import { generateOnDeviceInsights } from './analyticsEngine.ts';
import { encryptBackupObject, decryptBackupObject } from './cryptoBackup.js';
import { parseICS } from './icsUtils.js';
import type { ComputeWorkerRequest, ComputeWorkerResponse } from '../workers/computeWorker.ts';
import type { CalendarEvent, EncryptedPayload } from '../types/loom.d.ts';

export const ICS_WORKER_THRESHOLD_EVENTS = 100;

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
}

let workerInstance: Worker | null = null;
let workerFailed = false;
let nextRequestId = 1;
const pending = new Map<number, PendingRequest>();

export function isComputeWorkerSupported(): boolean {
  return typeof Worker !== 'undefined' && !workerFailed;
}

function rejectAllPending(reason: Error): void {
  for (const [, entry] of pending.entries()) {
    entry.reject(reason);
  }
  pending.clear();
}

function getWorker(): Worker | null {
  if (!isComputeWorkerSupported()) return null;
  if (workerInstance) return workerInstance;

  try {
    const instance = new Worker(new URL('../workers/computeWorker.ts', import.meta.url), {
      type: 'module',
    });

    instance.onmessage = (event: MessageEvent<ComputeWorkerResponse>) => {
      const msg = event.data;
      if (!msg || typeof msg.id !== 'number') return;
      const entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      if (msg.ok) {
        entry.resolve(msg.result);
      } else {
        entry.reject(new Error(msg.error || 'Worker computation failed.'));
      }
    };

    instance.onerror = () => {
      workerFailed = true;
      workerInstance = null;
      rejectAllPending(new Error('Compute worker encountered an unexpected error.'));
    };

    workerInstance = instance;
    return instance;
  } catch {
    workerFailed = true;
    workerInstance = null;
    return null;
  }
}

export function terminateComputeWorker(): void {
  if (workerInstance) {
    workerInstance.terminate();
    workerInstance = null;
  }
  pending.clear();
}

function runInWorker<T>(
  type: ComputeWorkerRequest['type'],
  payload: ComputeWorkerRequest['payload']
): Promise<T> {
  const worker = getWorker();
  if (!worker) {
    return Promise.reject(new Error('Compute worker unavailable.'));
  }

  return new Promise<T>((resolve, reject) => {
    const id = nextRequestId;
    nextRequestId += 1;
    pending.set(id, {
      resolve: (value) => resolve(value as T),
      reject,
    });
    try {
      worker.postMessage({ id, type, payload } as ComputeWorkerRequest);
    } catch (err) {
      pending.delete(id);
      reject(err);
    }
  });
}

function localizeInsightResults(
  insights: Array<Record<string, any>>,
  t?: TranslateFn
): Array<Record<string, any>> {
  if (!t) return insights;
  return insights.map((ins) => {
    if (ins?.kind !== 'tag_evening' || typeof ins.id !== 'string') return ins;
    const tagId = ins.id.replace(/^tag-evening-/, '');
    const trKey = `mood.activities.${tagId}`;
    const trVal = t(trKey);
    if (!trVal || trVal === trKey) return ins;
    return {
      ...ins,
      params: {
        ...(ins.params || {}),
        tag: trVal,
      },
    };
  });
}

export function estimateIcsEventCount(icsText: string): number {
  if (!icsText || typeof icsText !== 'string') return 0;
  let count = 0;
  let idx = 0;
  const marker = 'BEGIN:VEVENT';
  while (idx !== -1) {
    idx = icsText.indexOf(marker, idx);
    if (idx !== -1) {
      count += 1;
      idx += marker.length;
    }
  }
  return count;
}

/**
 * Computes on-device mood/energy/habit correlations in the background Web Worker.
 * Falls back cleanly to main-thread execution if `Worker` is unavailable.
 */
export async function computeInsightsAsync(
  userData: Record<string, unknown> = {},
  t?: TranslateFn
): Promise<Array<Record<string, any>>> {
  if (isComputeWorkerSupported()) {
    try {
      const results = await runInWorker<Array<Record<string, any>>>('analytics', { userData });
      return localizeInsightResults(results, t);
    } catch {
      // Graceful fallback when worker fails in constrained environments
    }
  }
  return generateOnDeviceInsights(userData, t);
}

/**
 * Encrypts a backup object using PBKDF2-SHA256 + AES-GCM-256 off the main thread.
 */
export async function encryptBackupAsync(
  dataObj: unknown,
  passphrase: string
): Promise<EncryptedPayload & { schemaVersion: number }> {
  if (isComputeWorkerSupported()) {
    try {
      return await runInWorker<EncryptedPayload & { schemaVersion: number }>('encryptBackup', {
        dataObj,
        passphrase,
      });
    } catch (err) {
      // Propagate validation errors (e.g. short passphrase); fall back only if worker died
      if (!workerFailed) throw err;
    }
  }
  return encryptBackupObject(dataObj, passphrase) as Promise<EncryptedPayload & { schemaVersion: number }>;
}

/**
 * Decrypts a backup payload using PBKDF2-SHA256 + AES-GCM-256 off the main thread.
 */
export async function decryptBackupAsync(
  payload: Record<string, unknown>,
  passphrase: string
): Promise<Record<string, unknown>> {
  if (!payload || !payload.encrypted) return payload;
  if (isComputeWorkerSupported()) {
    try {
      return await runInWorker<Record<string, unknown>>('decryptBackup', { payload, passphrase });
    } catch (err) {
      if (!workerFailed) throw err;
    }
  }
  return decryptBackupObject(payload, passphrase);
}

/**
 * Parses `.ics` calendars inline for small feeds (<= 100 events) and offloads
 * heavier feeds (> 100 events) to the background Web Worker.
 */
export async function parseICSAsync(icsText: string): Promise<Array<Partial<CalendarEvent>>> {
  if (!icsText || typeof icsText !== 'string') return [];
  if (estimateIcsEventCount(icsText) > ICS_WORKER_THRESHOLD_EVENTS && isComputeWorkerSupported()) {
    try {
      return await runInWorker<Array<Partial<CalendarEvent>>>('parseICS', { icsText });
    } catch (err) {
      if (!workerFailed) throw err;
    }
  }
  return parseICS(icsText);
}

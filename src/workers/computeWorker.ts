import { generateOnDeviceInsights } from '../services/analyticsEngine.ts';
import { encryptBackupObject, decryptBackupObject } from '../services/cryptoBackup.js';
import { parseICS } from '../services/icsUtils.js';

export type ComputeWorkerRequest =
  | { id: number; type: 'analytics'; payload: { userData: Record<string, unknown> } }
  | { id: number; type: 'encryptBackup'; payload: { dataObj: unknown; passphrase: string } }
  | { id: number; type: 'decryptBackup'; payload: { payload: Record<string, unknown>; passphrase: string } }
  | { id: number; type: 'parseICS'; payload: { icsText: string } };

export type ComputeWorkerResponse =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: string };

interface WorkerScopeLike {
  onmessage: ((event: MessageEvent<ComputeWorkerRequest>) => void) | null;
  postMessage: (message: ComputeWorkerResponse) => void;
}

const workerScope = globalThis as unknown as WorkerScopeLike;

workerScope.onmessage = async (event: MessageEvent<ComputeWorkerRequest>) => {
  const msg = event.data;
  if (!msg || typeof msg.id !== 'number') return;

  try {
    let result: unknown;
    switch (msg.type) {
      case 'analytics':
        result = generateOnDeviceInsights(msg.payload?.userData ?? {});
        break;
      case 'encryptBackup':
        result = await encryptBackupObject(msg.payload.dataObj, msg.payload.passphrase);
        break;
      case 'decryptBackup':
        result = await decryptBackupObject(msg.payload.payload, msg.payload.passphrase);
        break;
      case 'parseICS':
        result = parseICS(msg.payload.icsText);
        break;
      default:
        throw new Error(`Unsupported worker task type.`);
    }
    workerScope.postMessage({ id: msg.id, ok: true, result });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Worker computation failed.';
    workerScope.postMessage({ id: msg.id, ok: false, error: errorMessage });
  }
};

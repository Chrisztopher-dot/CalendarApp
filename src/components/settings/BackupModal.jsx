import React, { useState, useEffect } from 'react';
import { X, Download, Upload, Shield, Database, HardDrive, Check, AlertTriangle, Calendar } from 'lucide-react';
import { exportUserData, importUserData, getStorageKey, getUserData, saveUserData, getDefaultUserData } from '../../services/storage';
import { exportEventsToICS, parseICS } from '../../services/icsUtils.js';
import {
  encryptBackupObject,
  decryptBackupObject,
  compressJsonToGzipBlob,
  decompressGzipBlobToJson,
  isGzipCompressionSupported,
  MIN_BACKUP_PASSPHRASE_LENGTH
} from '../../services/cryptoBackup.js';
import { getStorageEstimate } from '../../services/idbStorage.js';

const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_GZIP_IMPORT_BYTES = 25 * 1024 * 1024; // 25 MB compressed (~50 MB decompressed cap)
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import { getLocalTodayStr } from '../../utils/formatters.js';

export default function BackupModal({ isOpen, onClose, userEmail, userData }) {
  const { t, lang } = useLanguage();
  const { confirm } = useFeedback();
  const [importStatus, setImportStatus] = useState(null);
  const [error, setError] = useState('');
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [compressBackup, setCompressBackup] = useState(isGzipCompressionSupported());
  const [idbEstimate, setIdbEstimate] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setImportStatus(null);
      setError('');
      getStorageEstimate().then(setIdbEstimate).catch(() => {});
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleExport = async () => {
    setError('');
    setImportStatus(null);
    const trimmedPass = backupPassphrase.trim();
    if (!trimmedPass && !compressBackup) {
      exportUserData(userEmail);
      return;
    }
    if (trimmedPass && trimmedPass.length < MIN_BACKUP_PASSPHRASE_LENGTH) {
      setError(
        lang === 'sv'
          ? `Lösenfrasen för kryptering måste vara minst ${MIN_BACKUP_PASSPHRASE_LENGTH} tecken lång.`
          : `Encryption passphrase must be at least ${MIN_BACKUP_PASSPHRASE_LENGTH} characters long.`
      );
      return;
    }
    try {
      const payload = trimmedPass
        ? await encryptBackupObject(userData || {}, trimmedPass)
        : (userData || {});

      const shouldGzip = compressBackup && isGzipCompressionSupported();
      const blob = shouldGzip
        ? await compressJsonToGzipBlob(payload)
        : new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });

      const ext = shouldGzip ? '.json.gz' : '.json';
      const prefix = trimmedPass ? 'lifeatlas_encrypted_' : 'lifeatlas_backup_';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${prefix}${getLocalTodayStr()}${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      const label = trimmedPass && shouldGzip
        ? (lang === 'sv' ? 'Krypterad & gzip-komprimerad säkerhetskopia exporterad!' : 'Exported encrypted & gzip-compressed backup!')
        : trimmedPass
        ? (lang === 'sv' ? 'AES-GCM-krypterad säkerhetskopia exporterad!' : 'Exported AES-GCM encrypted backup!')
        : (lang === 'sv' ? 'Gzip-komprimerad säkerhetskopia exporterad!' : 'Exported gzip-compressed backup!');
      setImportStatus(label);
    } catch (err) {
      setError(err?.message || (lang === 'sv' ? 'Kunde inte exportera säkerhetskopian.' : 'Failed to export backup.'));
    }
  };

  const handleExportICS = () => {
    const count = (userData?.events || []).length;
    exportEventsToICS(userData?.events || []);
    setImportStatus(
      lang === 'sv' ? `Exporterade ${count} händelser till .ics` : `Exported ${count} events to .ics`
    );
  };

  const handleImportICS = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setImportStatus(null);

    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setError(lang === 'sv' ? 'Kalenderfilen är för stor (max 10 MB).' : 'Calendar file is too large (max 10 MB).');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = parseICS(String(event.target.result || ''));
        if (imported.length === 0) {
          setError(
            lang === 'sv'
              ? 'Inga giltiga kalenderhändelser hittades i .ics-filen.'
              : 'No valid calendar events found in the .ics file.'
          );
          return;
        }
        const nowIso = new Date().toISOString();
        const data = getUserData(userEmail) || getDefaultUserData(userEmail);
        const existingEvents = Array.isArray(data.events) ? data.events : [];
        const newEvents = imported.map((ev, idx) => ({
          ...ev,
          id: ev.id || `eve-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          createdAt: ev.createdAt || nowIso,
          updatedAt: nowIso,
        }));
        saveUserData(userEmail, { ...data, events: [...existingEvents, ...newEvents] });
        setImportStatus(
          lang === 'sv'
            ? `Importerade ${imported.length} händelser från .ics`
            : `Imported ${imported.length} events from .ics`
        );
      } catch {
        setError(lang === 'sv' ? 'Kunde inte tolka .ics-filen.' : 'Could not parse the .ics file.');
      }
    };
    reader.onerror = () => setError(t('backup.importReadError'));
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setImportStatus(null);

    const isGzip = /\.gz$/i.test(file.name) || file.type === 'application/gzip';
    const maxAllowed = isGzip ? MAX_GZIP_IMPORT_BYTES : MAX_IMPORT_FILE_BYTES;
    if (file.size > maxAllowed) {
      setError(
        lang === 'sv'
          ? `Säkerhetskopian är för stor (max ${isGzip ? 25 : 10} MB).`
          : `Backup file is too large (max ${isGzip ? 25 : 10} MB).`
      );
      e.target.value = '';
      return;
    }

    try {
      let parsed = isGzip
        ? await decompressGzipBlobToJson(file)
        : JSON.parse(await file.text());

      if (parsed && parsed.encrypted) {
        const pass = backupPassphrase.trim();
        if (!pass) {
          setError(
            lang === 'sv'
              ? 'Ange dekrypteringslösenfrasen i fältet ovan och välj den krypterade filen igen.'
              : 'Enter the decryption passphrase in the field above, then select the encrypted backup file again.'
          );
          e.target.value = '';
          return;
        }
        parsed = await decryptBackupObject(parsed, pass);
      }
      const hasExistingData =
        (userData?.events?.length || 0) > 0 ||
        (userData?.moods?.length || 0) > 0 ||
        (userData?.goals?.length || 0) > 0 ||
        (userData?.notes?.length || 0) > 0 ||
        (userData?.media?.length || 0) > 0 ||
        (userData?.habits?.length || 0) > 0 ||
        (userData?.calendarFeeds?.length || 0) > 0;
      if (hasExistingData) {
        const confirmed = await confirm({
          message: t('backup.importConfirm'),
          confirmLabel: t('backup.importBtn'),
          variant: 'primary'
        });
        if (!confirmed) {
          e.target.value = '';
          return;
        }
      }
      importUserData(userEmail, parsed);
      setImportStatus(t('backup.importSuccess'));
    } catch (err) {
      const msg = err?.message || '';
      if (/decompressed backup|unsupported backup|invalid key derivation|corrupted encrypted|invalid base64/i.test(msg)) {
        setError(msg);
      } else {
        setError(t('backup.importInvalidError'));
      }
    } finally {
      e.target.value = '';
    }
  };

  // Prefer IndexedDB StorageManager estimate when available; fall back to localStorage usage
  const STORAGE_QUOTA_BYTES = 5 * 1024 * 1024;
  const storageKey = getStorageKey(userEmail);
  let totalOriginBytes = 0;
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key) {
      const value = localStorage.getItem(key) || '';
      totalOriginBytes += new Blob([key, value]).size;
    }
  }
  const bytesUsed = idbEstimate?.supported && idbEstimate.usageBytes > 0
    ? idbEstimate.usageBytes
    : totalOriginBytes;
  const kbUsed = (bytesUsed / 1024).toFixed(1);
  const usagePercent = idbEstimate?.supported && idbEstimate.quotaBytes > 0
    ? Math.min(100, Math.round(idbEstimate.percentUsed))
    : Math.min(100, Math.round((bytesUsed / STORAGE_QUOTA_BYTES) * 100));
  const isStorageHigh = usagePercent >= 80;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4 py-8">
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 relative"
        >
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
            <div className="flex items-center space-x-2">
              <Database className="w-5 h-5 text-cyan-400" />
              <h3 className="text-base font-bold text-white">{t('backup.title')}</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('backup.close')}
              className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {importStatus && (
            <div className="mb-4 p-3 bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-300 rounded-xl flex items-center space-x-2">
              <Check className="w-4 h-4 flex-shrink-0" />
              <span>{importStatus}</span>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 bg-rose-950/60 border border-rose-800 text-xs text-rose-300 rounded-xl flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Storage Stats Box */}
          <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl mb-5">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="flex items-center space-x-1.5 font-medium text-slate-300">
                <HardDrive className={`w-3.5 h-3.5 ${isStorageHigh ? 'text-amber-400' : 'text-cyan-400'}`} />
                <span>{t('backup.storageUsed')}</span>
              </span>
              <span className={`font-semibold ${isStorageHigh ? 'text-amber-400' : 'text-cyan-400'}`}>
                {kbUsed} {t('backup.kbUsed')} ({usagePercent}%)
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mb-2.5 flex">
              {(() => {
                const mediaBytes = new Blob([JSON.stringify(userData?.media || [])]).size;
                const notesBytes = new Blob([JSON.stringify(userData?.notes || [])]).size;
                const eventsBytes = new Blob([JSON.stringify(userData?.events || [])]).size;
                const denom = Math.max(bytesUsed, 1);
                return (
                  <>
                    <div className="h-full bg-pink-500" style={{ width: `${Math.min(100, (mediaBytes / denom) * usagePercent)}%` }} title="Photos" />
                    <div className="h-full bg-purple-500" style={{ width: `${Math.min(100, (notesBytes / denom) * usagePercent)}%` }} title="Notes" />
                    <div className="h-full bg-cyan-500" style={{ width: `${Math.min(100, (eventsBytes / denom) * usagePercent)}%` }} title="Events" />
                    <div
                      className={`h-full ${usagePercent >= 90 ? 'bg-rose-500' : isStorageHigh ? 'bg-amber-400' : 'bg-emerald-500'}`}
                      style={{ width: `${Math.max(bytesUsed > 0 ? 1 : 0, usagePercent - ((mediaBytes + notesBytes + eventsBytes) / denom) * usagePercent)}%` }}
                      title="Other"
                    />
                  </>
                );
              })()}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-500 mb-2">
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-pink-500" />{t('backup.photos')}</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-500" />{t('backup.notes')}</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-cyan-500" />{t('backup.events')}</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />{lang === 'sv' ? 'Övrigt' : 'Other'}</span>
            </div>
            {isStorageHigh && (
              <p className="text-[10px] text-amber-300 mb-2.5 flex items-center space-x-1">
                <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                <span>{t('backup.storageQuotaWarning')}</span>
              </p>
            )}
            <div className="grid grid-cols-5 gap-2 text-center pt-2 border-t border-slate-800/80">
              <div>
                <div className="text-xs font-bold text-white">{userData?.events?.length || 0}</div>
                <div className="text-[10px] text-slate-500">{t('backup.events')}</div>
              </div>
              <div>
                <div className="text-xs font-bold text-white">{userData?.moods?.length || 0}</div>
                <div className="text-[10px] text-slate-500">{t('backup.moods')}</div>
              </div>
              <div>
                <div className="text-xs font-bold text-white">{userData?.goals?.length || 0}</div>
                <div className="text-[10px] text-slate-500">{t('backup.goals')}</div>
              </div>
              <div>
                <div className="text-xs font-bold text-white">{userData?.notes?.length || 0}</div>
                <div className="text-[10px] text-slate-500">{t('backup.notes')}</div>
              </div>
              <div>
                <div className="text-xs font-bold text-white">{userData?.media?.length || 0}</div>
                <div className="text-[10px] text-slate-500">{t('backup.photos')}</div>
              </div>
            </div>
          </div>

          {/* Optional encryption passphrase & gzip compression */}
          <div className="mb-4 space-y-2">
            <input
              type="password"
              autoComplete="new-password"
              value={backupPassphrase}
              onChange={(e) => setBackupPassphrase(e.target.value)}
              placeholder={
                lang === 'sv'
                  ? 'Valfri lösenfras (minst 8 tecken) för krypterad JSON-export/import'
                  : 'Optional passphrase (min 8 chars) for encrypted JSON export/import'
              }
              className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
            />
            {isGzipCompressionSupported() && (
              <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950/60 border border-slate-800 cursor-pointer">
                <span className="text-[11px] text-slate-300">
                  {lang === 'sv'
                    ? 'Komprimera säkerhetskopian med gzip (.json.gz) för mindre filer'
                    : 'Compress backup with gzip (.json.gz) for smaller files'}
                </span>
                <input
                  type="checkbox"
                  checked={compressBackup}
                  onChange={(e) => setCompressBackup(e.target.checked)}
                  className="w-4 h-4 rounded accent-cyan-500"
                />
              </label>
            )}
          </div>

          {/* Actions Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            {/* Export button */}
            <button
              type="button"
              onClick={handleExport}
              className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-cyan-500/50 hover:bg-slate-800/40 text-left transition group"
            >
              <Download className="w-6 h-6 text-cyan-400 mb-2 group-hover:scale-110 transition-transform" />
              <div className="text-xs font-bold text-white">{t('backup.exportBtn')}</div>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {t('backup.exportDesc')}
              </p>
            </button>

            {/* Import button */}
            <label className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-cyan-500/50 hover:bg-slate-800/40 text-left transition group cursor-pointer block">
              <input
                type="file"
                accept=".json,.gz,application/json,application/gzip"
                onChange={handleImportFile}
                className="hidden"
              />
              <Upload className="w-6 h-6 text-purple-400 mb-2 group-hover:scale-110 transition-transform" />
              <div className="text-xs font-bold text-white">{t('backup.importBtn')}</div>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {t('backup.importDesc')}
              </p>
            </label>

            {/* ICS Export button */}
            <button
              type="button"
              onClick={handleExportICS}
              className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500/50 hover:bg-slate-800/40 text-left transition group"
            >
              <Calendar className="w-6 h-6 text-emerald-400 mb-2 group-hover:scale-110 transition-transform" />
              <div className="text-xs font-bold text-white">
                {lang === 'sv' ? 'Exportera kalender (.ics)' : 'Export Calendar (.ics)'}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {lang === 'sv' ? 'Kompatibel med Google, Apple & Outlook' : 'Google, Apple & Outlook compatible'}
              </p>
            </button>

            {/* ICS Import button */}
            <label className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/50 hover:bg-slate-800/40 text-left transition group cursor-pointer block">
              <input
                type="file"
                accept=".ics,text/calendar"
                onChange={handleImportICS}
                className="hidden"
              />
              <Upload className="w-6 h-6 text-amber-400 mb-2 group-hover:scale-110 transition-transform" />
              <div className="text-xs font-bold text-white">
                {lang === 'sv' ? 'Importera kalender (.ics)' : 'Import Calendar (.ics)'}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {lang === 'sv' ? 'Lägg till händelser från en .ics-fil' : 'Add events from an .ics file'}
              </p>
            </label>
          </div>

          {/* Isolation note */}
          <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800 flex items-start space-x-2 text-[11px] text-slate-500">
            <Shield className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
            <span className="break-all">
              {t('backup.isolationNote')} <code className="text-cyan-400">{storageKey}</code>.
            </span>
          </div>

          <div className="mt-5 text-right">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition"
            >
              {t('backup.close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

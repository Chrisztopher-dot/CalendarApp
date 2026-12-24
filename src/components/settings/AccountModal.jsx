import React, { useState, useEffect } from 'react';
import { X, Shield, KeyRound, Trash2, CheckCircle2, AlertTriangle, Eye, EyeOff, LogOut, Bell, HardDrive } from 'lucide-react';
import { changeUserPassword, deleteUserAccount, logoutUser } from '../../services/auth.js';
import { saveUserData } from '../../services/storage.js';
import { getStorageEstimate } from '../../services/idbStorage.js';
import { resolveReminderHours } from '../../services/reminderUtils.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function AccountModal({ isOpen, onClose, currentUser, userData }) {
  const { lang } = useLanguage();
  const { confirm, toast } = useFeedback();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const [deletePassword, setDeletePassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const initialHours = resolveReminderHours(userData?.settings);
  const [morningHour, setMorningHour] = useState(initialHours.morning);
  const [afternoonHour, setAfternoonHour] = useState(initialHours.afternoon);
  const [eveningHour, setEveningHour] = useState(initialHours.evening);
  const [browserNotifs, setBrowserNotifs] = useState(Boolean(userData?.settings?.browserNotifications));
  const [storageInfo, setStorageInfo] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setDeletePassword('');
    setError('');
    setSuccess('');
    setShowPasswords(false);

    const hours = resolveReminderHours(userData?.settings);
    setMorningHour(hours.morning);
    setAfternoonHour(hours.afternoon);
    setEveningHour(hours.evening);
    setBrowserNotifs(Boolean(userData?.settings?.browserNotifications));

    getStorageEstimate().then(setStorageInfo).catch(() => {});

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, userData?.settings]);

  const handleSaveReminderSettings = async () => {
    if (!userData || !currentUser?.email) return;
    const hours = resolveReminderHours({
      reminderHours: {
        morning: morningHour,
        afternoon: afternoonHour,
        evening: eveningHour,
      },
    });
    let enabled = browserNotifs;
    if (enabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          enabled = false;
          setBrowserNotifs(false);
          toast(
            lang === 'sv'
              ? 'Webbläsarnotiser nekades — du ser fortfarande påminnelser i appen.'
              : 'Browser notifications denied — reminders remain visible in the app.',
            'info'
          );
        }
      } catch {
        enabled = false;
        setBrowserNotifs(false);
      }
    }

    saveUserData(currentUser.email, {
      ...userData,
      settings: {
        ...(userData.settings || {}),
        reminderHours: hours,
        browserNotifications: enabled,
      },
    });
    setMorningHour(hours.morning);
    setAfternoonHour(hours.afternoon);
    setEveningHour(hours.evening);
    toast(lang === 'sv' ? 'Påminnelseinställningar sparade!' : 'Reminder settings saved!', 'success');
  };

  if (!isOpen || !currentUser) return null;

  const isDemo = Boolean(currentUser.isDemo);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 8) {
      setError(lang === 'sv' ? 'Nytt lösenord måste vara minst 8 tecken.' : 'New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(lang === 'sv' ? 'Lösenorden matchar inte.' : 'Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await changeUserPassword(currentUser.email, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess(lang === 'sv' ? 'Lösenordet har uppdaterats.' : 'Password updated successfully.');
      toast(lang === 'sv' ? 'Lösenord uppdaterat!' : 'Password updated!', 'success');
    } catch (err) {
      setError(err?.message || (lang === 'sv' ? 'Kunde inte uppdatera lösenordet.' : 'Could not update password.'));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!deletePassword) {
      setError(lang === 'sv' ? 'Ange ditt lösenord för att bekräfta.' : 'Enter your password to confirm.');
      return;
    }

    const confirmed = await confirm({
      title: lang === 'sv' ? 'Ta bort konto?' : 'Delete account?',
      message: lang === 'sv'
        ? 'Detta tar permanent bort ditt lokala konto och all sparad data i denna webbläsare.'
        : 'This will permanently delete your local account and all saved data in this browser.',
      confirmLabel: lang === 'sv' ? 'Ta bort konto' : 'Delete account',
      variant: 'danger'
    });
    if (!confirmed) return;

    setLoading(true);
    try {
      await deleteUserAccount(currentUser.email, deletePassword);
      toast(lang === 'sv' ? 'Kontot har tagits bort.' : 'Account deleted.', 'info');
      onClose();
    } catch (err) {
      setError(err?.message || (lang === 'sv' ? 'Kunde inte ta bort kontot.' : 'Could not delete account.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4 py-8">
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-5"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-sm font-bold text-cyan-400 flex-shrink-0">
                {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white truncate">{currentUser.name}</h3>
                <p className="text-[11px] text-slate-400 truncate">{currentUser.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {success && (
            <div className="p-3 bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-300 rounded-xl flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {error && (
            <div className="p-3 bg-rose-950/60 border border-rose-800 text-xs text-rose-300 rounded-xl flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Security badge */}
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start space-x-2 text-[11px] text-slate-400">
            <Shield className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
            <span>
              {isDemo
                ? (lang === 'sv'
                  ? 'Du använder demoläget. Skapa ett eget lokalt konto för att spara dina egna uppgifter privat i webbläsaren.'
                  : 'You are in Demo Mode. Create a local account to keep your own private data in this browser.')
                : (lang === 'sv'
                  ? 'Ditt lösenord lagras lokalt med saltad PBKDF2-SHA256 (310 000 iterationer). All data stannar i denna webbläsare.'
                  : 'Your password is stored locally with salted PBKDF2-SHA256 (310,000 iterations). All data stays in this browser.')}
            </span>
          </div>

          {/* Reminders & Storage Preferences */}
          <div className="space-y-3 pt-1 border-t border-slate-800/80">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 pt-2">
              <Bell className="w-3.5 h-3.5 text-amber-400" />
              <span>{lang === 'sv' ? 'Påminnelser & Notiser' : 'Reminders & Notifications'}</span>
            </h4>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'morning', label: lang === 'sv' ? 'Morgon' : 'Morning', value: morningHour, setter: setMorningHour },
                { key: 'afternoon', label: lang === 'sv' ? 'Eftermiddag' : 'Afternoon', value: afternoonHour, setter: setAfternoonHour },
                { key: 'evening', label: lang === 'sv' ? 'Kväll' : 'Evening', value: eveningHour, setter: setEveningHour },
              ].map((item) => (
                <label key={item.key} className="space-y-1">
                  <span className="text-[10px] text-slate-500 block">{item.label}</span>
                  <select
                    value={item.value}
                    onChange={(e) => item.setter(Number(e.target.value))}
                    className="w-full px-2 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 cursor-pointer">
              <span className="text-[11px] text-slate-300">
                {lang === 'sv' ? 'Visa webbläsarnotiser vid check-in' : 'Show browser notifications for check-ins'}
              </span>
              <input
                type="checkbox"
                checked={browserNotifs}
                onChange={(e) => setBrowserNotifs(e.target.checked)}
                className="w-4 h-4 rounded accent-cyan-500"
              />
            </label>
            <button
              type="button"
              onClick={handleSaveReminderSettings}
              className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition"
            >
              {lang === 'sv' ? 'Spara påminnelsetider' : 'Save reminder preferences'}
            </button>

            {storageInfo?.supported && (
              <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 inline-flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{lang === 'sv' ? 'Lagring (IndexedDB)' : 'Storage (IndexedDB)'}</span>
                  </span>
                  <span className="text-slate-300 font-medium">
                    {formatBytes(storageInfo.usageBytes)} / {formatBytes(storageInfo.quotaBytes)}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all"
                    style={{ width: `${Math.max(1, Math.min(100, storageInfo.percentUsed))}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {isDemo ? (
            <button
              type="button"
              onClick={() => {
                logoutUser();
                onClose();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center space-x-2 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>{lang === 'sv' ? 'Avsluta demoläge / Logga in' : 'Exit Demo Mode / Sign in'}</span>
            </button>
          ) : (
            <>
              {/* Change Password */}
              <form onSubmit={handleChangePassword} className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{lang === 'sv' ? 'Byt lösenord' : 'Change Password'}</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowPasswords((v) => !v)}
                    className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1"
                  >
                    {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showPasswords ? (lang === 'sv' ? 'Dölj' : 'Hide') : (lang === 'sv' ? 'Visa' : 'Show')}</span>
                  </button>
                </div>

                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={lang === 'sv' ? 'Nuvarande lösenord' : 'Current password'}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={lang === 'sv' ? 'Nytt lösenord (minst 8 tecken)' : 'New password (min 8 characters)'}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={lang === 'sv' ? 'Bekräfta nytt lösenord' : 'Confirm new password'}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-semibold transition"
                >
                  {lang === 'sv' ? 'Uppdatera lösenord' : 'Update password'}
                </button>
              </form>

              {/* Danger Zone: Delete Account */}
              <form onSubmit={handleDeleteAccount} className="space-y-2.5 pt-4 border-t border-slate-800">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{lang === 'sv' ? 'Ta bort konto' : 'Delete Account'}</span>
                </h4>
                <p className="text-[11px] text-slate-500">
                  {lang === 'sv'
                    ? 'Tips: Exportera en backup först om du vill spara din data.'
                    : 'Tip: Export a backup first if you want to keep your data.'}
                </p>
                <div className="flex gap-2">
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder={lang === 'sv' ? 'Bekräfta med lösenord' : 'Confirm with password'}
                    className="flex-1 px-3 py-2 text-xs bg-slate-950 border border-rose-900/50 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-rose-500"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-3.5 py-2 rounded-lg bg-rose-600/90 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold transition flex-shrink-0"
                  >
                    {lang === 'sv' ? 'Radera' : 'Delete'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect, useRef } from 'react';
import { X, Shield, KeyRound, Trash2, CheckCircle2, AlertTriangle, Eye, EyeOff, LogOut, Bell, HardDrive, Sun, BatteryCharging, Sparkles } from 'lucide-react';
import { changeUserPassword, deleteUserAccount, logoutUser } from '../../services/auth.js';
import { saveUserData } from '../../services/storage.js';
import { getStorageEstimate } from '../../services/idbStorage.js';
import { resolveReminderHours } from '../../services/reminderUtils.js';
import { resolveEnergyCapacity } from '../../services/energyBudget.js';
import { NORDIC_CITIES } from '../../data/swedishCalendarExtras.js';
import { loadAiConfig, saveAiConfig, clearAiConfig, DEFAULT_AI_CONFIG } from '../../services/aiAssistant.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function AccountModal({ isOpen, onClose, currentUser, userData }) {
  const { t, lang, setLang, supportedLanguages } = useLanguage();
  const { solarCity, setSolarCity } = useTheme();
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
  const [energyCapacity, setEnergyCapacity] = useState(resolveEnergyCapacity(userData?.settings));
  const [aiProvider, setAiProvider] = useState('local');
  const [aiApiKey, setAiApiKey] = useState('');
  const [aiEndpoint, setAiEndpoint] = useState(DEFAULT_AI_CONFIG.endpoint);
  const [aiModel, setAiModel] = useState('');
  const [storageInfo, setStorageInfo] = useState(null);
  const settingsRef = useRef(userData?.settings);
  settingsRef.current = userData?.settings;

  // Reset form state only when the modal transitions from closed -> open
  useEffect(() => {
    if (!isOpen) return;
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setDeletePassword('');
    setError('');
    setSuccess('');
    setShowPasswords(false);

    const hours = resolveReminderHours(settingsRef.current);
    setMorningHour(hours.morning);
    setAfternoonHour(hours.afternoon);
    setEveningHour(hours.evening);
    setBrowserNotifs(Boolean(settingsRef.current?.browserNotifications));
    setEnergyCapacity(resolveEnergyCapacity(settingsRef.current));

    loadAiConfig()
      .then((cfg) => {
        setAiProvider(cfg.provider || 'local');
        setAiApiKey(cfg.apiKey || '');
        setAiEndpoint(cfg.endpoint || DEFAULT_AI_CONFIG.endpoint);
        setAiModel(cfg.model || '');
      })
      .catch(() => {});

    getStorageEstimate().then(setStorageInfo).catch(() => {});
  }, [isOpen]);

  // Separate Escape key listener so parent re-renders never wipe typed fields
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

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
          toast(t('account.browserNotifsDenied'), 'info');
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
        energyCapacity: resolveEnergyCapacity({ energyCapacity }),
        solarCity,
      },
    });
    setMorningHour(hours.morning);
    setAfternoonHour(hours.afternoon);
    setEveningHour(hours.evening);
    toast(t('account.remindersSaved'), 'success');
  };

  const handleSaveAiSettings = async () => {
    await saveAiConfig({
      provider: aiProvider,
      apiKey: aiApiKey,
      endpoint: aiEndpoint,
      model: aiModel,
    });
    toast(t('assistant.aiSaved'), 'success');
  };

  const handleClearAiKey = async () => {
    const reset = await clearAiConfig();
    setAiProvider(reset.provider);
    setAiApiKey('');
    setAiEndpoint(reset.endpoint);
    setAiModel('');
    toast(t('assistant.aiCleared'), 'info');
  };

  if (!isOpen || !currentUser) return null;

  const isDemo = Boolean(currentUser.isDemo);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 8) {
      setError(t('account.passwordTooShort'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t('account.passwordMismatch'));
      return;
    }

    setLoading(true);
    try {
      await changeUserPassword(currentUser.email, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess(t('account.passwordUpdated'));
      toast(t('account.passwordUpdatedToast'), 'success');
    } catch (err) {
      setError(err?.message || t('account.passwordUpdateError'));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!deletePassword) {
      setError(t('account.deletePasswordRequired'));
      return;
    }

    const confirmed = await confirm({
      title: t('account.deleteConfirmTitle'),
      message: t('account.deleteConfirmMessage'),
      confirmLabel: t('account.deleteConfirmBtn'),
      variant: 'danger'
    });
    if (!confirmed) return;

    setLoading(true);
    try {
      await deleteUserAccount(currentUser.email, deletePassword);
      toast(t('account.accountDeleted'), 'info');
      onClose();
    } catch (err) {
      setError(err?.message || t('account.accountDeleteError'));
    } finally {
      setLoading(false);
    }
  };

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
          className="loom-glass w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-5 animate-fade-in"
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
              {isDemo ? t('account.demoSecurityHint') : t('account.localSecurityHint')}
            </span>
          </div>

          {/* Reminders & Storage Preferences */}
          <div className="space-y-3 pt-1 border-t border-slate-800/80">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 pt-2">
              <Bell className="w-3.5 h-3.5 text-amber-400" />
              <span>{t('account.remindersTitle')}</span>
            </h4>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'morning', label: t('account.morning'), value: morningHour, setter: setMorningHour },
                { key: 'afternoon', label: t('account.afternoon'), value: afternoonHour, setter: setAfternoonHour },
                { key: 'evening', label: t('account.evening'), value: eveningHour, setter: setEveningHour },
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
                {t('account.browserNotifsLabel')}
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
              {t('account.saveRemindersBtn')}
            </button>

            {/* Language, Solar Ambient City & Daily Energy Budget Capacity */}
            <label className="space-y-1 block pt-2 border-t border-slate-800/60">
              <span className="text-[10px] text-slate-500 block">Language / Språk</span>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-sky-500"
              >
                {supportedLanguages.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.flag} {item.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <label className="space-y-1">
                <span className="text-[10px] text-slate-500 flex items-center gap-1">
                  <Sun className="w-3 h-3 text-amber-400" />
                  <span>{t('solar.cityLabel')}</span>
                </span>
                <select
                  value={solarCity}
                  onChange={(e) => setSolarCity(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-sky-500"
                >
                  {Object.entries(NORDIC_CITIES).map(([key, info]) => (
                    <option key={key} value={key}>{info.name}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[10px] text-slate-500 flex items-center gap-1">
                  <BatteryCharging className="w-3 h-3 text-emerald-400" />
                  <span>{t('energy.title')} (h)</span>
                </span>
                <select
                  value={energyCapacity}
                  onChange={(e) => setEnergyCapacity(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-sky-500"
                >
                  {[2, 3, 4, 5, 6, 8].map((h) => (
                    <option key={h} value={h}>{h}h / {t('calendar.day').toLowerCase()}</option>
                  ))}
                </select>
              </label>
            </div>

            {/* Optional BYOK AI Assistant Configuration (IndexedDB only) */}
            <div className="space-y-2.5 pt-3 border-t border-slate-800/60">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                <span>{t('assistant.settingsTitle')}</span>
              </h4>
              <p className="text-[11px] text-slate-500 leading-snug">
                {aiProvider === 'local' ? t('assistant.privacyLocal') : t('assistant.privacyByok')}
              </p>
              <select
                value={aiProvider}
                onChange={(e) => setAiProvider(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-sky-500"
              >
                <option value="local">{t('assistant.providerLocal')}</option>
                <option value="gemini">{t('assistant.providerGemini')}</option>
                <option value="openai">{t('assistant.providerOpenAI')}</option>
              </select>

              {aiProvider !== 'local' && (
                <div className="space-y-2">
                  <input
                    type="password"
                    autoComplete="off"
                    value={aiApiKey}
                    onChange={(e) => setAiApiKey(e.target.value)}
                    placeholder={t('assistant.apiKeyPlaceholder')}
                    className="w-full px-3 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                  />
                  {aiProvider === 'openai' && (
                    <input
                      type="url"
                      value={aiEndpoint}
                      onChange={(e) => setAiEndpoint(e.target.value)}
                      placeholder={t('assistant.endpointLabel')}
                      className="w-full px-3 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                    />
                  )}
                  <input
                    type="text"
                    value={aiModel}
                    onChange={(e) => setAiModel(e.target.value)}
                    placeholder={aiProvider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini'}
                    className="w-full px-3 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                  />
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSaveAiSettings}
                  className="flex-1 py-1.5 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition"
                >
                  {t('assistant.saveAiBtn')}
                </button>
                {(aiApiKey || aiProvider !== 'local') && (
                  <button
                    type="button"
                    onClick={handleClearAiKey}
                    className="py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
                  >
                    {t('assistant.clearAiBtn')}
                  </button>
                )}
              </div>
            </div>

            {storageInfo?.supported && (
              <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 inline-flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{t('account.storageLabel')}</span>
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
              <span>{t('account.exitDemoBtn')}</span>
            </button>
          ) : (
            <>
              {/* Change Password */}
              <form onSubmit={handleChangePassword} className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{t('account.changePasswordTitle')}</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowPasswords((v) => !v)}
                    className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1"
                  >
                    {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showPasswords ? t('account.hide') : t('account.show')}</span>
                  </button>
                </div>

                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={t('account.currentPasswordPlaceholder')}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t('account.newPasswordPlaceholder')}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t('account.confirmPasswordPlaceholder')}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-semibold transition"
                >
                  {t('account.updatePasswordBtn')}
                </button>
              </form>

              {/* Danger Zone: Delete Account */}
              <form onSubmit={handleDeleteAccount} className="space-y-2.5 pt-4 border-t border-slate-800">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('account.deleteTitle')}</span>
                </h4>
                <p className="text-[11px] text-slate-500">
                  {t('account.deleteTip')}
                </p>
                <div className="flex gap-2">
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder={t('account.deletePasswordPlaceholder')}
                    className="flex-1 px-3 py-2 text-xs bg-slate-950 border border-rose-900/50 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-3.5 py-2 rounded-lg bg-rose-600/90 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold transition flex-shrink-0"
                  >
                    {t('account.deleteBtn')}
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

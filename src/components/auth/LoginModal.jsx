import React, { useState } from 'react';
import {
  Shield,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Lock,
  Mail,
  User,
  CheckCircle2,
  KeyRound,
  Check,
  Eye,
  EyeOff
} from 'lucide-react';
import { 
  loginUser, 
  registerUser, 
  loginAsDemo, 
  checkUserExists, 
  resetUserPassword 
} from '../../services/auth';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import LoomLogo from '../common/LoomLogo.jsx';

export default function LoginModal({ onLoginSuccess }) {
  const { t, lang, setLang } = useLanguage();
  const [isRegister, setIsRegister] = useState(false);
  const [isForgot, setIsForgot] = useState(false);
  const [forgotStep, setForgotStep] = useState(1); // 1 = enter email, 2 = enter new password

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Submit login or register
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    setLoading(true);

    try {
      if (isRegister) {
        if (password.length < 8) {
          setError(lang === 'sv' ? 'Lösenordet måste vara minst 8 tecken långt.' : 'Password must be at least 8 characters long.');
          setLoading(false);
          return;
        }
        if (password !== registerConfirmPassword) {
          setError(t('auth.passwordsDoNotMatch'));
          setLoading(false);
          return;
        }
        const user = await registerUser(name, email, password);
        onLoginSuccess(user);
      } else {
        const user = await loginUser(email, password);
        onLoginSuccess(user);
      }
    } catch (err) {
      setError(err.message || (lang === 'sv' ? 'Ett fel uppstod.' : 'Error occurred'));
    } finally {
      setLoading(false);
    }
  };

  // Instant Demo Mode login
  const handleDemoLogin = () => {
    setError('');
    setSuccessMessage('');
    setLoading(true);
    try {
      const user = loginAsDemo();
      onLoginSuccess(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Forgot Password - Step 1: Verify Email
  const handleVerifyEmail = (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(lang === 'sv' ? 'Ange en giltig e-postadress.' : 'Please enter a valid email address.');
      return;
    }

    if (!checkUserExists(cleanEmail)) {
      setError(t('auth.userNotFound'));
      return;
    }

    setForgotStep(2);
  };

  // Forgot Password - Step 2: Set New Password
  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 8) {
      setError(lang === 'sv' ? 'Lösenordet måste vara minst 8 tecken långt.' : 'Password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(t('auth.passwordsDoNotMatch'));
      return;
    }

    try {
      setLoading(true);
      await resetUserPassword(email, newPassword);
      setSuccessMessage(t('auth.passwordResetSuccess'));
      setIsForgot(false);
      setForgotStep(1);
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.message || 'Error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenForgot = () => {
    setIsForgot(true);
    setIsRegister(false);
    setForgotStep(1);
    setError('');
    setSuccessMessage('');
  };

  const handleBackToLogin = () => {
    setIsForgot(false);
    setIsRegister(false);
    setForgotStep(1);
    setError('');
    setNewPassword('');
    setConfirmPassword('');
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-md">
      <div className="min-h-full flex items-center justify-center p-4 py-8">
        <div className="loom-glass w-full max-w-md rounded-3xl shadow-2xl p-6 sm:p-8 relative animate-fade-in">
        {/* Language switch top-right in modal */}
        <div className="absolute top-4 right-4">
          <button
            type="button"
            onClick={() => setLang(lang === 'sv' ? 'en' : 'sv')}
            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-950 border border-slate-800 text-slate-300 hover:text-white transition"
          >
            {lang === 'sv' ? '🇸🇪 SV' : '🇺🇸 EN'}
          </button>
        </div>

        {/* Header Icon */}
        <div className="flex justify-center mb-6">
          {isForgot ? (
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center shadow-xl shadow-sky-500/20">
              <KeyRound className="w-7 h-7 text-white" />
            </div>
          ) : (
            <LoomLogo size={56} className="shadow-xl shadow-sky-500/15 rounded-2xl" />
          )}
        </div>

        {/* Modal Header Titles */}
        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold text-white tracking-tight">
            {isForgot ? t('auth.resetPasswordTitle') : t('app.title')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {isForgot 
              ? (forgotStep === 1 ? t('auth.resetPasswordDesc') : t('auth.resetStep2Desc'))
              : t('app.subtitle')}
          </p>
        </div>

        {/* Success Alert Banner */}
        {successMessage && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-300 flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Error Alert Banner */}
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-950/50 border border-red-800/60 text-xs text-red-300">
            {error}
          </div>
        )}

        {/* FORGOT PASSWORD FLOW */}
        {isForgot ? (
          <div>
            {forgotStep === 1 ? (
              <form onSubmit={handleVerifyEmail} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('auth.email')}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      placeholder="name@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-sm font-semibold transition shadow-lg shadow-cyan-500/20"
                >
                  {t('auth.resetStep1Btn')}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                {/* Verified Email Badge */}
                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400 truncate max-w-[200px]">{email}</span>
                  <span className="text-emerald-400 font-semibold flex items-center space-x-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>OK</span>
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('auth.newPassword')}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      placeholder="••••••••"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('auth.confirmPassword')}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-sm font-semibold transition shadow-lg shadow-cyan-500/20"
                >
                  {t('auth.saveNewPasswordBtn')}
                </button>
              </form>
            )}

            {/* Back to Login */}
            <div className="mt-5 text-center">
              <button
                type="button"
                onClick={handleBackToLogin}
                className="text-xs text-slate-400 hover:text-white transition flex items-center justify-center space-x-1.5 mx-auto"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t('auth.backToLogin')}</span>
              </button>
            </div>
          </div>
        ) : (
          /* STANDARD LOGIN / REGISTER FLOW */
          <div>
            {/* Demo Mode Action Button */}
            <div className="mb-6 p-4 rounded-xl bg-gradient-to-r from-cyan-950/60 via-slate-900 to-blue-950/60 border border-cyan-500/30">
              <div className="flex items-center space-x-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1.5">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span>{t('auth.quickStartTitle')}</span>
              </div>
              <p className="text-xs text-slate-300 mb-3">
                {t('auth.quickStartDesc')}
              </p>
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-sm font-semibold flex items-center justify-center space-x-2 shadow-lg shadow-cyan-500/25 transition active:scale-[0.98]"
              >
                <span>{t('auth.openDemoBtn')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="relative flex py-2 items-center mb-5">
              <div className="flex-grow border-t border-slate-800"></div>
              <span className="flex-shrink mx-4 text-xs uppercase font-medium text-slate-500">
                {t('auth.orLoginWith')}
              </span>
              <div className="flex-grow border-t border-slate-800"></div>
            </div>

            {/* Login / Register Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {isRegister && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('auth.yourName')}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        autoComplete="name"
                        placeholder="Anna Andersson"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                      />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('auth.email')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-300">
                    {t('auth.password')}
                  </label>
                  {!isRegister && (
                    <button
                      type="button"
                      onClick={handleOpenForgot}
                      className="text-xs text-cyan-400 hover:text-cyan-300 transition"
                    >
                      {t('auth.forgotPassword')}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={isRegister ? 8 : undefined}
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-9 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2.5 p-0.5 text-slate-500 hover:text-slate-300"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {isRegister && password.length > 0 && (
                  <p className={`text-[11px] mt-1 ${password.length >= 8 ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {password.length >= 8
                      ? (lang === 'sv' ? '✓ Minst 8 tecken' : '✓ At least 8 characters')
                      : (lang === 'sv' ? `Minst 8 tecken krävs (${password.length}/8)` : `Minimum 8 characters (${password.length}/8)`)}
                  </p>
                )}
              </div>

              {isRegister && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('auth.confirmPassword')}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="••••••••"
                      value={registerConfirmPassword}
                      onChange={(e) => setRegisterConfirmPassword(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold transition border border-slate-700"
              >
                {isRegister ? t('auth.createAccount') : t('auth.login')}
              </button>
            </form>

            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setIsRegister(!isRegister);
                  setRegisterConfirmPassword('');
                  setError('');
                  setSuccessMessage('');
                }}
                className="text-xs text-cyan-400 hover:underline"
              >
                {isRegister ? t('auth.haveAccount') : t('auth.newUser')}
              </button>
            </div>
          </div>
        )}

        {/* LocalStorage Security Note */}
        <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-start space-x-2 text-[11px] text-slate-500">
          <Shield className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
          <p>
            {t('auth.privacyNote')} <code className="text-cyan-400">localStorage["organizerData_..."]</code>.
          </p>
        </div>
        </div>
      </div>
    </div>
  );
}

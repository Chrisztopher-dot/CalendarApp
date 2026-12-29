import React, { useState } from 'react';
import {
  Sun,
  Moon,
  Calendar as CalendarIcon,
  BookOpen,
  TrendingUp,
  Target,
  LogOut,
  Download,
  RotateCcw,
  Menu,
  X,
  Search,
  Sparkles,
  Plus,
} from 'lucide-react';
import { logoutUser, resetDemoData } from '../../services/auth';
import { useLanguage } from '../../i18n/LanguageContext';
import { useTheme } from '../../theme/ThemeContext';
import { useFeedback } from '../common/FeedbackContext.jsx';
import LoomLogo from '../common/LoomLogo.jsx';
import LanguageSwitcher from '../common/LanguageSwitcher.jsx';
import NotificationBell from './NotificationBell';

export default function Navbar({
  activeTab,
  setActiveTab,
  currentUser,
  onOpenBackup,
  onOpenAccount,
  onOpenCommandPalette,
  onOpenAssistant,
  onOpenQuickCapture,
  userData,
  onOpenMoodCheckIn,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { t } = useLanguage();
  const { isLight, toggleTheme } = useTheme();
  const { confirm, toast } = useFeedback();

  const navItems = [
    { id: 'today', label: t('ia.navToday'), shortcut: 'G T', icon: Sun },
    { id: 'calendar', label: t('ia.navCalendar'), shortcut: 'G C', icon: CalendarIcon },
    { id: 'journal', label: t('ia.navJournal'), shortcut: 'G J', icon: BookOpen },
    { id: 'insights', label: t('ia.navInsights'), shortcut: 'G I', icon: TrendingUp },
    { id: 'goals', label: t('ia.navGoals'), shortcut: 'G G', icon: Target },
  ];

  const handleResetDemo = async () => {
    const confirmed = await confirm({
      message: t('nav.resetConfirm'),
      confirmLabel: t('nav.resetDemo'),
      variant: 'danger',
    });
    if (confirmed) {
      resetDemoData();
      toast(t('nav.resetDone'), 'success');
    }
  };

  return (
    <>
      {/* Desktop Left Sidebar (md+) — Linear / Things 3 personal OS shell */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex md:flex-col md:w-56 lg:w-60 flex-shrink-0 sticky top-0 h-screen z-40 bg-slate-900/80 backdrop-blur-md border-r border-slate-800 px-3 py-4"
      >
        {/* Brand */}
        <button
          type="button"
          onClick={() => setActiveTab('today')}
          className="flex items-center gap-2.5 px-2 pb-4 mb-3 border-b border-slate-800/70 text-left focus:outline-none group"
        >
          <div className="group-hover:scale-105 transition-transform flex-shrink-0">
            <LoomLogo size={32} />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold tracking-tight bg-gradient-to-r from-white via-slate-200 to-cyan-400 bg-clip-text text-transparent">
              {t('app.title')}
            </div>
            <p className="text-[9.5px] leading-tight text-slate-400">{t('app.tagline')}</p>
          </div>
        </button>

        {/* Global Quick Actions */}
        <div className="space-y-1 mb-4">
          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              title="Command Palette (Cmd/Ctrl + K)"
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-800 hover:border-slate-700 text-xs text-slate-400 hover:text-white transition"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="w-3.5 h-3.5" />
                <span>{t('ia.searchLabel')}</span>
              </span>
              <kbd className="text-[10px] font-mono text-slate-500">⌘K</kbd>
            </button>
          )}
          {onOpenQuickCapture && (
            <button
              type="button"
              onClick={onOpenQuickCapture}
              title={`${t('ia.quickCaptureTitle')} (Cmd/Ctrl + J)`}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-sky-500/10 border border-sky-500/25 hover:border-sky-500/50 text-xs text-sky-300 hover:text-white transition"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <Plus className="w-3.5 h-3.5" />
                <span>{t('ia.quickCaptureShort')}</span>
              </span>
              <kbd className="text-[10px] font-mono text-sky-400/80">⌘J</kbd>
            </button>
          )}
        </div>

        {/* 5 Streamlined Top-Level Modules */}
        <nav className="space-y-1 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                title={`${item.label} (${item.shortcut})`}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium transition group ${
                  isActive
                    ? 'bg-sky-500/15 text-sky-400 shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-sky-400' : 'text-slate-400 group-hover:text-slate-200'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                <kbd className="text-[9px] font-mono text-slate-600 group-hover:text-slate-400 flex-shrink-0">
                  {item.shortcut}
                </kbd>
              </button>
            );
          })}

          {onOpenAssistant && (
            <button
              type="button"
              onClick={onOpenAssistant}
              title={`${t('assistant.title')} (G A)`}
              className="w-full flex items-center justify-between px-2.5 py-2 mt-3 rounded-xl text-xs font-medium text-sky-300 bg-sky-950/30 border border-sky-500/20 hover:border-sky-500/45 transition group"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-4 h-4 flex-shrink-0 text-sky-400" />
                <span className="truncate">{t('assistant.title')}</span>
              </span>
              <kbd className="text-[9px] font-mono text-sky-400/70 flex-shrink-0">G A</kbd>
            </button>
          )}
        </nav>

        {/* Utility Footer */}
        <div className="pt-3 mt-3 border-t border-slate-800/80 space-y-2.5">
          {currentUser?.isDemo && (
            <button
              type="button"
              onClick={handleResetDemo}
              className="w-full flex items-center justify-center gap-1.5 text-[11px] text-amber-300 hover:text-amber-200 bg-amber-950/40 hover:bg-amber-900/50 border border-amber-700/50 px-2.5 py-1.5 rounded-lg transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t('nav.resetDemo')}</span>
            </button>
          )}

          <div className="flex items-center justify-between gap-1 px-0.5">
            <LanguageSwitcher align="left" />
            <div className="flex items-center gap-0.5">
              <NotificationBell
                userData={userData}
                onOpenMoodCheckIn={onOpenMoodCheckIn}
                setActiveTab={setActiveTab}
              />
              <button
                type="button"
                onClick={toggleTheme}
                title={isLight ? t('nav.darkMode') : t('nav.lightMode')}
                aria-label={isLight ? t('nav.darkMode') : t('nav.lightMode')}
                className="p-1.5 text-slate-400 hover:text-amber-400 hover:bg-slate-800/80 rounded-lg transition"
              >
                {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onOpenBackup}
                title={t('nav.backup')}
                aria-label={t('nav.backup')}
                className="p-1.5 text-slate-400 hover:text-cyan-400 hover:bg-slate-800/80 rounded-lg transition"
              >
                <Download className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-800/60">
            <button
              type="button"
              onClick={onOpenAccount}
              title={t('account.title')}
              className="flex items-center gap-2 min-w-0 flex-1 rounded-lg p-1 hover:bg-slate-800/70 transition text-left"
            >
              <div className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[11px] font-bold text-cyan-400 flex-shrink-0">
                {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-200 truncate">
                  {currentUser?.name || t('app.user')}
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {currentUser?.isDemo ? t('app.demoActive') : currentUser?.email}
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={logoutUser}
              title={t('nav.logout')}
              aria-label={t('nav.logout')}
              className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800/80 rounded-lg transition flex-shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Header (< md) */}
      <header className="md:hidden sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 px-4">
        <div className="flex items-center justify-between h-14">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="flex items-center space-x-2.5 text-left focus:outline-none"
          >
            <LoomLogo size={30} />
            <span className="text-base font-bold tracking-tight bg-gradient-to-r from-white via-slate-200 to-cyan-400 bg-clip-text text-transparent">
              {t('app.title')}
            </span>
          </button>

          <div className="flex items-center space-x-1">
            {onOpenAssistant && (
              <button
                type="button"
                onClick={onOpenAssistant}
                aria-label={t('assistant.title')}
                title={t('assistant.title')}
                className="p-1.5 text-sky-400 hover:text-sky-300 rounded-lg hover:bg-slate-800"
              >
                <Sparkles className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              title={isLight ? t('nav.darkMode') : t('nav.lightMode')}
              aria-label={isLight ? t('nav.darkMode') : t('nav.lightMode')}
              className="p-1.5 text-slate-400 hover:text-amber-400 rounded-lg hover:bg-slate-800"
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <NotificationBell
              userData={userData}
              onOpenMoodCheckIn={onOpenMoodCheckIn}
              setActiveTab={setActiveTab}
            />
            <LanguageSwitcher compact />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-800 py-3 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {onOpenCommandPalette && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenCommandPalette();
                    setMobileMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-slate-800 text-slate-200 rounded-md hover:bg-slate-700"
                >
                  <Search className="w-3.5 h-3.5 text-sky-400" />
                  <span>{t('ia.searchLabel')}</span>
                  <kbd className="text-[10px] font-mono text-slate-400">⌘K</kbd>
                </button>
              )}
              {currentUser?.isDemo && (
                <button
                  type="button"
                  onClick={() => {
                    handleResetDemo();
                    setMobileMenuOpen(false);
                  }}
                  className="px-2.5 py-1.5 text-xs bg-amber-950/50 text-amber-300 border border-amber-700/50 rounded-md hover:bg-amber-900/50"
                >
                  {t('nav.resetDemo')}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onOpenAccount?.();
                  setMobileMenuOpen(false);
                }}
                className="px-2.5 py-1.5 text-xs bg-slate-800 text-slate-300 rounded-md hover:bg-slate-700"
              >
                {t('account.title')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenBackup();
                  setMobileMenuOpen(false);
                }}
                className="px-2.5 py-1.5 text-xs bg-slate-800 text-slate-300 rounded-md hover:bg-slate-700"
              >
                {t('nav.backup')}
              </button>
              <button
                type="button"
                onClick={logoutUser}
                className="px-2.5 py-1.5 text-xs bg-red-900/30 text-red-300 border border-red-800/40 rounded-md hover:bg-red-900/50"
              >
                {t('nav.logout')}
              </button>
            </div>
          </div>
        )}
      </header>
    </>
  );
}

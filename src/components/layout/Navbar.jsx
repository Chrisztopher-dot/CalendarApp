import React, { useState } from 'react';
import { 
  LayoutDashboard,
  Calendar as CalendarIcon, 
  Smile, 
  Target, 
  Layers, 
  BookOpen, 
  Image as ImageIcon, 
  TrendingUp, 
  LogOut, 
  Download, 
  RotateCcw,
  Menu,
  X,
  Sun,
  Moon,
  Search
} from 'lucide-react';
import { logoutUser, resetDemoData } from '../../services/auth';
import { useLanguage } from '../../i18n/LanguageContext';
import { useTheme } from '../../theme/ThemeContext';
import { useFeedback } from '../common/FeedbackContext.jsx';
import NotificationBell from './NotificationBell';

export default function Navbar({ 
  activeTab, 
  setActiveTab, 
  currentUser, 
  onOpenBackup,
  onOpenAccount,
  onOpenCommandPalette,
  userData,
  onOpenMoodCheckIn
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { t, lang, setLang } = useLanguage();
  const { isLight, toggleTheme } = useTheme();
  const { confirm, toast } = useFeedback();

  const navItems = [
    { id: 'dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
    { id: 'calendar', label: t('nav.calendar'), icon: CalendarIcon },
    { id: 'mood', label: t('nav.mood'), icon: Smile },
    { id: 'stats', label: t('nav.stats'), icon: TrendingUp },
    { id: 'goals', label: t('nav.goals'), icon: Target },
    { id: 'sections', label: t('nav.sections'), icon: Layers },
    { id: 'notes', label: t('nav.notes'), icon: BookOpen },
    { id: 'media', label: t('nav.media'), icon: ImageIcon },
  ];

  const handleResetDemo = async () => {
    const confirmed = await confirm({
      message: t('nav.resetConfirm'),
      confirmLabel: t('nav.resetDemo'),
      variant: 'danger'
    });
    if (confirmed) {
      resetDemoData();
      toast(t('nav.resetDone'), 'success');
    }
  };

  const toggleLanguage = () => {
    setLang(lang === 'sv' ? 'en' : 'sv');
  };

  return (
    <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Row: Brand & User Actions */}
        <div className="flex items-center justify-between h-14 py-2">
          {/* Logo & Brand */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center space-x-3 text-left focus:outline-none group"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20 group-hover:scale-105 transition-transform">
              <CalendarIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-lg font-bold bg-gradient-to-r from-white via-slate-200 to-cyan-400 bg-clip-text text-transparent">
                  {t('app.title')}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">{t('app.tagline')}</p>
            </div>
          </button>

          {/* Desktop & Tablet User Controls (md+) */}
          <div className="hidden md:flex items-center space-x-2">
            {/* Command Palette Shortcut Button */}
            {onOpenCommandPalette && (
              <button
                type="button"
                onClick={onOpenCommandPalette}
                title="Command Palette (Cmd/Ctrl + K)"
                className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 text-xs text-slate-400 hover:text-white transition"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">⌘K</span>
              </button>
            )}

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={isLight ? t('nav.darkMode') : t('nav.lightMode')}
              aria-label={isLight ? t('nav.darkMode') : t('nav.lightMode')}
              className="p-2 text-slate-400 hover:text-amber-400 hover:bg-slate-800/80 rounded-lg transition"
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {/* Language Switcher Button */}
            <button
              type="button"
              onClick={toggleLanguage}
              title={lang === 'sv' ? 'Switch to English (US holidays)' : 'Växla till svenska (svenska helgdagar)'}
              className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition shadow-sm whitespace-nowrap"
            >
              <span>{lang === 'sv' ? '🇸🇪 SV' : '🇺🇸 EN'}</span>
            </button>

            {currentUser?.isDemo && (
              <button
                type="button"
                onClick={handleResetDemo}
                title={t('nav.resetDemo')}
                className="flex items-center space-x-1.5 text-xs text-amber-300 hover:text-amber-200 bg-amber-950/40 hover:bg-amber-900/50 border border-amber-700/50 px-2.5 py-1.5 rounded-lg transition whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('nav.resetDemo')}</span>
              </button>
            )}

            {/* Notification Reminder Bell */}
            <NotificationBell 
              userData={userData}
              onOpenMoodCheckIn={onOpenMoodCheckIn}
              setActiveTab={setActiveTab}
            />

            <button
              type="button"
              onClick={onOpenBackup}
              title={t('nav.backup')}
              aria-label={t('nav.backup')}
              className="p-2 text-slate-400 hover:text-cyan-400 hover:bg-slate-800/80 rounded-lg transition"
            >
              <Download className="w-4 h-4" />
            </button>

            {/* Profile badge */}
            <div className="flex items-center space-x-2 pl-2 border-l border-slate-800">
              <button
                type="button"
                onClick={onOpenAccount}
                title={lang === 'sv' ? 'Kontoinställningar & säkerhet' : 'Account & security settings'}
                className="flex items-center space-x-2 rounded-lg p-1 hover:bg-slate-800/70 transition"
              >
                <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-cyan-400 flex-shrink-0">
                  {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <div className="text-left hidden lg:block">
                  <div className="text-xs font-semibold text-slate-200 truncate max-w-[130px]">
                    {currentUser?.name || t('app.user')}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate max-w-[130px]">
                    {currentUser?.isDemo ? t('app.demoActive') : currentUser?.email}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={logoutUser}
                title={t('nav.logout')}
                aria-label={t('nav.logout')}
                className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800/80 rounded-lg transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile menu hamburger button (< md) */}
          <div className="flex items-center space-x-1.5 md:hidden">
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
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={lang === 'sv' ? 'Switch to English' : 'Växla till svenska'}
              className="px-2 py-1 rounded bg-slate-800 text-xs font-bold text-slate-200"
            >
              {lang === 'sv' ? '🇸🇪' : '🇺🇸'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Second Row (md+): Clean Navigation Tab Bar */}
        <nav className="hidden md:flex flex-wrap items-center gap-1 py-1.5 border-t border-slate-800/60">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-cyan-500/15 text-cyan-400 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-800 bg-slate-900 px-4 pt-2 pb-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  isActive
                    ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-4 mt-2 border-t border-slate-800 space-y-3">
            <div className="text-xs text-slate-400">
              {t('nav.loggedInAs')} <span className="text-white font-medium">{currentUser?.name}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  toggleLanguage();
                  setMobileMenuOpen(false);
                }}
                className="px-2.5 py-1.5 text-xs bg-slate-800 text-slate-300 rounded-md hover:bg-slate-700"
              >
                {lang === 'sv' ? '🇸🇪 SV' : '🇺🇸 EN'}
              </button>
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
                {lang === 'sv' ? 'Konto' : 'Account'}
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
        </div>
      )}
    </header>
  );
}

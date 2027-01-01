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
  PanelLeftClose,
  PanelLeftOpen,
  PanelRight,
  Settings,
} from 'lucide-react';
import { logoutUser, resetDemoData } from '../../services/auth';
import { useLanguage } from '../../i18n/LanguageContext';
import { useTheme } from '../../theme/ThemeContext';
import { useWorkspace } from '../../contexts/WorkspaceContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import LoomLogo from '../common/LoomLogo.jsx';
import LanguageSwitcher from '../common/LanguageSwitcher.jsx';
import NotificationBell from './NotificationBell';

export default function LeftRail({
  activeTab,
  setActiveTab,
  currentUser,
  onOpenBackup,
  onOpenAccount,
  onOpenCommandPalette,
  onOpenQuickCapture,
  userData,
  onOpenMoodCheckIn,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { t } = useLanguage();
  const { isLight, toggleTheme, daylight } = useTheme();
  const { railCollapsed, toggleRail, openAssistantInspector, toggleInspector } = useWorkspace();
  const { confirm, toast } = useFeedback();

  const navItems = [
    {
      id: 'today',
      label: t('ia.navToday'),
      shortcut: 'G T',
      icon: Sun,
      activeBg: 'bg-amber-500/14 text-amber-300 ring-1 ring-amber-400/25',
      activeIcon: 'text-amber-400',
      hoverIcon: 'group-hover:text-amber-300',
    },
    {
      id: 'calendar',
      label: t('ia.navCalendar'),
      shortcut: 'G C',
      icon: CalendarIcon,
      activeBg: 'bg-sky-500/14 text-sky-300 ring-1 ring-sky-400/25',
      activeIcon: 'text-sky-400',
      hoverIcon: 'group-hover:text-sky-300',
    },
    {
      id: 'journal',
      label: t('ia.navJournal'),
      shortcut: 'G J',
      icon: BookOpen,
      activeBg: 'bg-purple-500/14 text-purple-300 ring-1 ring-purple-400/25',
      activeIcon: 'text-purple-400',
      hoverIcon: 'group-hover:text-purple-300',
    },
    {
      id: 'insights',
      label: t('ia.navInsights'),
      shortcut: 'G I',
      icon: TrendingUp,
      activeBg: 'bg-emerald-500/14 text-emerald-300 ring-1 ring-emerald-400/25',
      activeIcon: 'text-emerald-400',
      hoverIcon: 'group-hover:text-emerald-300',
    },
    {
      id: 'goals',
      label: t('ia.navGoals'),
      shortcut: 'G G',
      icon: Target,
      activeBg: 'bg-rose-500/14 text-rose-300 ring-1 ring-rose-400/25',
      activeIcon: 'text-rose-400',
      hoverIcon: 'group-hover:text-rose-300',
    },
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

  const solarLabel = daylight?.city && daylight?.sunset
    ? `${daylight.city} · ${daylight.sunset}`
    : '';

  return (
    <>
      {/* Desktop Slim Left Rail (lg+): 220px expanded / 56px collapsed icon rail */}
      <aside
        aria-label="Primary navigation"
        className={`hidden lg:flex lg:flex-col flex-shrink-0 h-full bg-slate-900 border-r border-slate-800 transition-[width] duration-150 ${
          railCollapsed ? 'w-[56px]' : 'w-[220px]'
        }`}
      >
        {/* Aligned 48px Header */}
        <div
          className={`h-12 flex items-center border-b border-slate-800 flex-shrink-0 ${
            railCollapsed ? 'justify-center px-1' : 'justify-between px-3'
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            title={t('app.title')}
            className="flex items-center gap-2 min-w-0 text-left focus:outline-none"
          >
            <LoomLogo size={24} className="flex-shrink-0" />
            {!railCollapsed && (
              <span className="text-[14px] font-semibold tracking-tight text-slate-100 truncate">
                {t('app.title')}
              </span>
            )}
          </button>

          {!railCollapsed && (
            <button
              type="button"
              onClick={toggleRail}
              title={t('workspace.collapseRail')}
              aria-label={t('workspace.collapseRail')}
              className="p-1 rounded-md text-slate-500 hover:text-slate-200 hover:bg-slate-800/60 transition"
            >
              <PanelLeftClose className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          )}
        </div>

        {/* Expand button when collapsed */}
        {railCollapsed && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={toggleRail}
              title={t('workspace.expandRail')}
              aria-label={t('workspace.expandRail')}
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-200 hover:bg-slate-800/60 transition"
            >
              <PanelLeftOpen className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        )}

        {/* Quick Command Search Bar */}
        <div className={railCollapsed ? 'px-2 pt-2 pb-1' : 'px-2.5 pt-3 pb-2'}>
          <button
            type="button"
            onClick={onOpenCommandPalette}
            title={`${t('ia.searchLabel')} (Cmd/Ctrl + K)`}
            className={`w-full flex items-center rounded-lg bg-slate-950/60 border border-slate-800 hover:bg-slate-800/50 text-xs text-slate-400 hover:text-slate-100 transition ${
              railCollapsed ? 'justify-center p-1.5' : 'justify-between px-2.5 py-1.5'
            }`}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Search className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.5} />
              {!railCollapsed && <span className="truncate">{t('ia.searchLabel')}</span>}
            </span>
            {!railCollapsed && <kbd className="loom-kbd flex-shrink-0">⌘K</kbd>}
          </button>
        </div>

        {/* 5 Core Modules */}
        <nav className={`flex-1 overflow-y-auto space-y-0.5 ${railCollapsed ? 'px-1.5 py-2' : 'px-2 py-2'}`}>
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
                className={`w-full flex items-center rounded-xl text-[13px] font-medium transition group ${
                  railCollapsed ? 'justify-center p-2' : 'justify-between px-2.5 py-2'
                } ${
                  isActive
                    ? item.activeBg
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 flex-shrink-0 transition ${
                      isActive ? item.activeIcon : `text-slate-500 ${item.hoverIcon}`
                    }`}
                    strokeWidth={isActive ? 1.85 : 1.6}
                  />
                  {!railCollapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!railCollapsed && (
                  <kbd className="font-mono text-[10px] text-slate-500 group-hover:text-slate-300 flex-shrink-0">
                    {item.shortcut}
                  </kbd>
                )}
              </button>
            );
          })}

          {/* Assistant shortcut docked inside Right Inspector */}
          <button
            type="button"
            onClick={openAssistantInspector}
            title={`${t('assistant.title')} (G A)`}
            className={`w-full flex items-center mt-4 rounded-xl text-[13px] font-medium bg-gradient-to-r from-sky-500/12 via-cyan-500/10 to-emerald-500/12 border border-sky-400/20 text-sky-300 hover:from-sky-500/20 hover:to-emerald-500/20 transition group ${
              railCollapsed ? 'justify-center p-2' : 'justify-between px-2.5 py-2'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Sparkles className="w-4 h-4 flex-shrink-0 text-cyan-400" strokeWidth={1.75} />
              {!railCollapsed && <span className="truncate">{t('workspace.assistantTab')}</span>}
            </span>
            {!railCollapsed && (
              <kbd aria-hidden="true" className="font-mono text-[10px] text-sky-300 group-hover:text-sky-200 flex-shrink-0">
                G A
              </kbd>
            )}
          </button>
        </nav>

        {/* Pinned Footer: Solar status, theme, settings, user */}
        <div className="border-t border-slate-800 p-2 space-y-2 flex-shrink-0">
          {!railCollapsed && solarLabel && (
            <div className="flex items-center gap-2 px-2 py-1 text-[11px] font-mono tabular-nums text-slate-500">
              <Sun className="w-3.5 h-3.5 text-amber-400/90 flex-shrink-0" strokeWidth={1.5} />
              <span className="truncate">{solarLabel}</span>
            </div>
          )}

          {!railCollapsed && currentUser?.isDemo && (
            <button
              type="button"
              onClick={handleResetDemo}
              className="w-full flex items-center justify-center gap-1.5 text-[11px] text-amber-300 hover:bg-amber-900/50 bg-amber-950/40 border border-amber-700/40 px-2 py-1 rounded-lg transition"
            >
              <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
              <span>{t('nav.resetDemo')}</span>
            </button>
          )}

          <div
            className={`flex items-center ${
              railCollapsed ? 'flex-col gap-1' : 'justify-between px-0.5'
            }`}
          >
            {!railCollapsed && <LanguageSwitcher align="left" direction="up" />}
            <div className={`flex items-center ${railCollapsed ? 'flex-col gap-0.5' : 'gap-0.5'}`}>
              <NotificationBell
                userData={userData}
                onOpenMoodCheckIn={onOpenMoodCheckIn}
                setActiveTab={setActiveTab}
                placement={railCollapsed ? 'side' : 'up'}
              />
              <button
                type="button"
                onClick={toggleTheme}
                title={isLight ? t('nav.darkMode') : t('nav.lightMode')}
                aria-label={isLight ? t('nav.darkMode') : t('nav.lightMode')}
                className="p-1.5 text-slate-500 hover:text-slate-100 hover:bg-slate-800/60 rounded-md transition"
              >
                {isLight ? <Moon className="w-4 h-4" strokeWidth={1.5} /> : <Sun className="w-4 h-4" strokeWidth={1.5} />}
              </button>
              <button
                type="button"
                onClick={onOpenBackup}
                title={t('nav.backup')}
                aria-label={t('nav.backup')}
                className="p-1.5 text-slate-500 hover:text-slate-100 hover:bg-slate-800/60 rounded-md transition"
              >
                <Download className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          <div
            className={`flex items-center pt-1.5 border-t border-slate-800/70 ${
              railCollapsed ? 'justify-center' : 'justify-between gap-1'
            }`}
          >
            <button
              type="button"
              onClick={onOpenAccount}
              title={t('account.title')}
              className={`flex items-center gap-2 rounded-md p-1 hover:bg-slate-800/60 transition text-left min-w-0 ${
                railCollapsed ? '' : 'flex-1'
              }`}
            >
              <Settings className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" strokeWidth={1.5} />
              {!railCollapsed && (
                <span className="text-[11px] font-medium text-slate-300 truncate">
                  {currentUser?.name || t('account.title')}
                </span>
              )}
            </button>
            {!railCollapsed && (
              <button
                type="button"
                onClick={logoutUser}
                title={t('nav.logout')}
                aria-label={t('nav.logout')}
                className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-slate-800/60 rounded-md transition flex-shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile / Tablet Compact Header (< lg) */}
      <header className="lg:hidden sticky top-0 z-40 h-12 bg-slate-900 border-b border-slate-800 px-3 flex-shrink-0">
        <div className="flex items-center justify-between h-full">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="flex items-center gap-2 text-left focus:outline-none"
          >
            <LoomLogo size={24} />
            <span className="text-[14px] font-semibold tracking-tight text-slate-100">
              {t('app.title')}
            </span>
          </button>

          <div className="flex items-center gap-1">
            <NotificationBell
              userData={userData}
              onOpenMoodCheckIn={onOpenMoodCheckIn}
              setActiveTab={setActiveTab}
              placement="down"
            />
            {onOpenQuickCapture && (
              <button
                type="button"
                onClick={onOpenQuickCapture}
                aria-label={t('ia.quickCaptureTitle')}
                className="p-1.5 text-sky-400 hover:bg-slate-800/60 rounded-md"
              >
                <Plus className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
            <button
              type="button"
              onClick={toggleInspector}
              aria-label={t('workspace.showInspector')}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800/60 rounded-md"
            >
              <PanelRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              title={isLight ? t('nav.darkMode') : t('nav.lightMode')}
              aria-label={isLight ? t('nav.darkMode') : t('nav.lightMode')}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800/60 rounded-md"
            >
              {isLight ? <Moon className="w-4 h-4" strokeWidth={1.5} /> : <Sun className="w-4 h-4" strokeWidth={1.5} />}
            </button>
            <LanguageSwitcher compact />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800/60 rounded-md"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" strokeWidth={1.5} /> : <Menu className="w-4 h-4" strokeWidth={1.5} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="absolute inset-x-0 top-12 bg-slate-900 border-b border-slate-800 px-3 py-3 z-50">
            <div className="flex flex-wrap items-center gap-2">
              {onOpenCommandPalette && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenCommandPalette();
                    setMobileMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-slate-800 text-slate-200 rounded-md"
                >
                  <Search className="w-3.5 h-3.5 text-sky-400" strokeWidth={1.5} />
                  <span>{t('ia.searchLabel')}</span>
                  <kbd className="loom-kbd">⌘K</kbd>
                </button>
              )}
              {currentUser?.isDemo && (
                <button
                  type="button"
                  onClick={() => {
                    handleResetDemo();
                    setMobileMenuOpen(false);
                  }}
                  className="px-2.5 py-1.5 text-xs bg-amber-950/50 text-amber-300 border border-amber-700/40 rounded-md"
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
                className="px-2.5 py-1.5 text-xs bg-slate-800 text-slate-300 rounded-md"
              >
                {t('account.title')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenBackup();
                  setMobileMenuOpen(false);
                }}
                className="px-2.5 py-1.5 text-xs bg-slate-800 text-slate-300 rounded-md"
              >
                {t('nav.backup')}
              </button>
              <button
                type="button"
                onClick={logoutUser}
                className="px-2.5 py-1.5 text-xs bg-rose-950/50 text-rose-300 border border-rose-800/40 rounded-md"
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

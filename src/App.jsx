import React, { useState, useEffect } from 'react';
import Navbar from './components/layout/Navbar';
import DashboardView from './components/dashboard/DashboardView';
import LoginModal from './components/auth/LoginModal';
import CalendarView from './components/calendar/CalendarView';
import MoodTracker from './components/mood/MoodTracker';
import StatisticsView from './components/stats/StatisticsView';
import GoalsView from './components/goals/GoalsView';
import LifeSectionsView from './components/sections/LifeSectionsView';
import NotesView from './components/notes/NotesView';
import MediaGallery from './components/media/MediaGallery';
import BackupModal from './components/settings/BackupModal';
import AccountModal from './components/settings/AccountModal';
import MoodCheckInModal from './components/mood/MoodCheckInModal';
import CommandPalette from './components/common/CommandPalette';
import EventModal from './components/calendar/EventModal';
import GoalModal from './components/goals/GoalModal';
import NoteModal from './components/notes/NoteModal';
import { getCurrentUser } from './services/auth';
import { getUserData, ensureUserData, getStorageKey } from './services/storage';
import { getDayCalendarInfo } from './data/calendarHolidays.js';
import { format } from 'date-fns';
import { Smile } from 'lucide-react';
import { useLanguage } from './i18n/LanguageContext.jsx';
import { capitalizeFirst, getDefaultMoodSlot } from './utils/formatters.js';

const VALID_TABS = new Set(['dashboard', 'calendar', 'mood', 'stats', 'goals', 'sections', 'notes', 'media']);

function getInitialTab() {
  const hash = window.location.hash.replace(/^#/, '');
  return VALID_TABS.has(hash) ? hash : 'dashboard';
}

export default function App() {
  const { t, lang, dateLocale } = useLanguage();
  const [currentUser, setCurrentUser] = useState(getCurrentUser());
  const [userData, setUserData] = useState(null);
  const [activeTab, setActiveTabState] = useState(getInitialTab);
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isQuickEventOpen, setIsQuickEventOpen] = useState(false);
  const [isQuickGoalOpen, setIsQuickGoalOpen] = useState(false);
  const [isQuickNoteOpen, setIsQuickNoteOpen] = useState(false);

  // Global Cmd/Ctrl + K shortcut for Command Palette + 'M' for quick mood check-in
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
        return;
      }
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }
      if (e.key.toLowerCase() === 'm' && currentUser?.email) {
        e.preventDefault();
        const targetDate = format(new Date(), 'yyyy-MM-dd');
        setQuickMoodDate(targetDate);
        setQuickMoodSlot(getDefaultMoodSlot(userData?.moods || [], targetDate));
        setIsQuickMoodOpen(true);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [currentUser?.email, userData?.moods]);

  const setActiveTab = (tab) => {
    if (!VALID_TABS.has(tab)) return;
    setActiveTabState(tab);
    if (window.location.hash !== `#${tab}`) {
      window.history.pushState(null, '', `#${tab}`);
    }
  };

  // Global Quick Mood Check-in Modal
  const [isQuickMoodOpen, setIsQuickMoodOpen] = useState(false);
  const [quickMoodDate, setQuickMoodDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [quickMoodSlot, setQuickMoodSlot] = useState('morning');

  // Load / Reload user data
  const loadData = () => {
    if (currentUser?.email) {
      const data = getUserData(currentUser.email) || ensureUserData(currentUser.email, currentUser.isDemo, currentUser.name);
      setUserData(data);
    } else {
      setUserData(null);
    }
  };

  useEffect(() => {
    loadData();

    // Listen for storage / auth changes
    const handleAuthChange = (e) => {
      const user = e.detail?.user || null;
      setCurrentUser(user);
    };

    const handleDataChange = (e) => {
      if (currentUser?.email && (!e.detail?.email || e.detail.email === currentUser.email)) {
        loadData();
      }
    };

    // Sync auth and user data across browser tabs
    const handleStorageEvent = (e) => {
      if (e.key === 'organizer_active_user' || e.key === null) {
        setCurrentUser(getCurrentUser());
      } else if (currentUser?.email && e.key === getStorageKey(currentUser.email)) {
        loadData();
      }
    };

    const handleHashChange = () => {
      const hash = window.location.hash.replace(/^#/, '');
      if (VALID_TABS.has(hash)) {
        setActiveTabState(hash);
      }
    };

    window.addEventListener('organizerAuthChanged', handleAuthChange);
    window.addEventListener('organizerDataChanged', handleDataChange);
    window.addEventListener('storage', handleStorageEvent);
    window.addEventListener('hashchange', handleHashChange);

    return () => {
      window.removeEventListener('organizerAuthChanged', handleAuthChange);
      window.removeEventListener('organizerDataChanged', handleDataChange);
      window.removeEventListener('storage', handleStorageEvent);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [currentUser?.email]);

  // Today info based on chosen language
  const todayInfo = getDayCalendarInfo(new Date(), lang);

  const handleOpenMoodCheckIn = (dateStr, slot) => {
    const targetDate = dateStr || format(new Date(), 'yyyy-MM-dd');
    const resolvedSlot = slot || getDefaultMoodSlot(userData?.moods || [], targetDate);
    setQuickMoodDate(targetDate);
    setQuickMoodSlot(resolvedSlot);
    setIsQuickMoodOpen(true);
  };

  // If not logged in, show login modal
  if (!currentUser) {
    return <LoginModal onLoginSuccess={(user) => setCurrentUser(user)} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-cyan-500 selection:text-white">
      {/* Top Navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentUser={currentUser}
        userData={userData}
        onOpenMoodCheckIn={handleOpenMoodCheckIn}
        onOpenBackup={() => setIsBackupOpen(true)}
        onOpenAccount={() => setIsAccountOpen(true)}
        onOpenCommandPalette={() => setIsCommandOpen(true)}
      />

      {/* Subheader: Calendar Info Bar (hidden on Dashboard where the hero already shows it) */}
      {activeTab !== 'dashboard' && (
        <div className="bg-slate-900/50 border-b border-slate-800/80 px-4 sm:px-6 lg:px-8 py-2.5">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-300">
              <span className="font-semibold text-white">
                {capitalizeFirst(format(new Date(), 'EEEE d MMMM yyyy', { locale: dateLocale }))}
              </span>
              {todayInfo.nameDay && (
                <>
                  <span className="text-slate-600">•</span>
                  <span className="text-slate-400">
                    {t('app.namedayLabel')} <strong className="text-cyan-400 font-medium">{todayInfo.nameDay}</strong>
                  </span>
                </>
              )}
              {todayInfo.holiday && (
                <>
                  <span className="text-slate-600">•</span>
                  <span className="text-red-400 font-semibold bg-red-950/60 px-2 py-0.5 rounded-full border border-red-900/50">
                    {todayInfo.flag} {todayInfo.holiday}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center space-x-3 text-slate-400">
              <button
                onClick={() => handleOpenMoodCheckIn(format(new Date(), 'yyyy-MM-dd'))}
                className="inline-flex items-center space-x-1 text-amber-300 hover:text-amber-200 transition"
              >
                <Smile className="w-3.5 h-3.5" />
                <span>{t('app.quickMoodBtn')}</span>
              </button>
              <span className="hidden sm:inline">•</span>
              <span className="text-[11px] text-slate-500 hidden sm:inline">
                {t('app.dataBadge')}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Body */}
      <main key={activeTab} className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 animate-fade-in">
        {activeTab === 'dashboard' && (
          <DashboardView
            userData={userData}
            currentUser={currentUser}
            onOpenMoodCheckIn={handleOpenMoodCheckIn}
            setActiveTab={setActiveTab}
            userEmail={currentUser.email}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            events={userData?.events || []}
            moods={userData?.moods || []}
            goals={userData?.goals || []}
            notes={userData?.notes || []}
            calendarFeeds={userData?.calendarFeeds || []}
            userEmail={currentUser.email}
            onOpenMoodCheckIn={handleOpenMoodCheckIn}
          />
        )}

        {activeTab === 'mood' && (
          <MoodTracker
            moods={userData?.moods || []}
            userEmail={currentUser.email}
          />
        )}

        {activeTab === 'stats' && (
          <StatisticsView
            moods={userData?.moods || []}
            events={userData?.events || []}
            goals={userData?.goals || []}
            notes={userData?.notes || []}
            media={userData?.media || []}
            habits={userData?.habits || []}
          />
        )}

        {activeTab === 'goals' && (
          <GoalsView
            goals={userData?.goals || []}
            userEmail={currentUser.email}
          />
        )}

        {activeTab === 'sections' && (
          <LifeSectionsView
            events={userData?.events || []}
            goals={userData?.goals || []}
            notes={userData?.notes || []}
            media={userData?.media || []}
            userEmail={currentUser.email}
          />
        )}

        {activeTab === 'notes' && (
          <NotesView
            notes={userData?.notes || []}
            userEmail={currentUser.email}
          />
        )}

        {activeTab === 'media' && (
          <MediaGallery
            media={userData?.media || []}
            userEmail={currentUser.email}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-950 py-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>{t('app.footerLeft')}</span>
          <span>{t('app.footerRight')}</span>
        </div>
      </footer>

      {/* Quick Mood Check-in Modal */}
      <MoodCheckInModal
        isOpen={isQuickMoodOpen}
        onClose={() => setIsQuickMoodOpen(false)}
        defaultDate={quickMoodDate}
        defaultSlot={quickMoodSlot}
        moods={userData?.moods || []}
        userEmail={currentUser.email}
      />

      {/* Backup & Export/Import Modal */}
      <BackupModal
        isOpen={isBackupOpen}
        onClose={() => setIsBackupOpen(false)}
        userEmail={currentUser.email}
        userData={userData}
      />

      {/* Account & Security Modal */}
      <AccountModal
        isOpen={isAccountOpen}
        onClose={() => setIsAccountOpen(false)}
        currentUser={currentUser}
      />

      {/* Command Palette (Cmd/Ctrl + K) */}
      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        userData={userData}
        setActiveTab={setActiveTab}
        onOpenMoodCheckIn={() => handleOpenMoodCheckIn(format(new Date(), 'yyyy-MM-dd'))}
        onOpenQuickEvent={() => setIsQuickEventOpen(true)}
        onOpenQuickGoal={() => setIsQuickGoalOpen(true)}
        onOpenQuickNote={() => setIsQuickNoteOpen(true)}
      />

      {/* Quick Action Modals triggered from Command Palette */}
      <EventModal
        isOpen={isQuickEventOpen}
        onClose={() => setIsQuickEventOpen(false)}
        selectedDate={format(new Date(), 'yyyy-MM-dd')}
        userEmail={currentUser.email}
      />
      <GoalModal
        isOpen={isQuickGoalOpen}
        onClose={() => setIsQuickGoalOpen(false)}
        userEmail={currentUser.email}
      />
      <NoteModal
        isOpen={isQuickNoteOpen}
        onClose={() => setIsQuickNoteOpen(false)}
        userEmail={currentUser.email}
      />
    </div>
  );
}

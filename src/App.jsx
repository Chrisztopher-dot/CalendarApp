import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import Navbar from './components/layout/Navbar';
import MobileBottomNav from './components/layout/MobileBottomNav';
import LoginModal from './components/auth/LoginModal';
import { getCurrentUser } from './services/auth';
import {
  getUserData,
  ensureUserData,
  getStorageKey,
  hydrateUserData,
  invalidateUserCache,
  subscribeCrossTabDataSync
} from './services/storage';
import { getDayCalendarInfo } from './data/calendarHolidays.js';
import { sendBrowserNotificationIfDue } from './services/reminderUtils.js';
import { format } from 'date-fns';
import { Smile, Sparkles } from 'lucide-react';
import { useLanguage } from './i18n/LanguageContext.jsx';
import { capitalizeFirst, getDefaultMoodSlot } from './utils/formatters.js';
import SolarAmbientLayer from './components/dashboard/SolarAmbientLayer.jsx';
import { runWithViewTransition } from './components/common/ViewTransition.js';

// Lazy-loaded primary views to shrink initial bundle size
const DashboardView = lazy(() => import('./components/dashboard/DashboardView'));
const CalendarView = lazy(() => import('./components/calendar/CalendarView'));
const MoodTracker = lazy(() => import('./components/mood/MoodTracker'));
const StatisticsView = lazy(() => import('./components/stats/StatisticsView'));
const GoalsView = lazy(() => import('./components/goals/GoalsView'));
const LifeSectionsView = lazy(() => import('./components/sections/LifeSectionsView'));
const NotesView = lazy(() => import('./components/notes/NotesView'));
const MediaGallery = lazy(() => import('./components/media/MediaGallery'));

// Lazy-loaded secondary modals
const BackupModal = lazy(() => import('./components/settings/BackupModal'));
const AccountModal = lazy(() => import('./components/settings/AccountModal'));
const MoodCheckInModal = lazy(() => import('./components/mood/MoodCheckInModal'));
const CommandPalette = lazy(() => import('./components/common/CommandPalette'));
const EventModal = lazy(() => import('./components/calendar/EventModal'));
const GoalModal = lazy(() => import('./components/goals/GoalModal'));
const NoteModal = lazy(() => import('./components/notes/NoteModal'));
const FocusTimerModal = lazy(() => import('./components/common/FocusTimerModal'));
const RitualModeModal = lazy(() => import('./components/rituals/RitualModeModal'));
const WeeklyReviewModal = lazy(() => import('./components/rituals/WeeklyReviewModal'));
const LoomAssistantPanel = lazy(() => import('./components/assistant/LoomAssistantPanel'));

function ViewSkeleton() {
  return (
    <div className="space-y-4 animate-pulse py-2" aria-busy="true" aria-label="Loading view">
      <div className="h-8 w-52 rounded-xl bg-slate-800/70" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="h-32 rounded-2xl bg-slate-800/50 border border-slate-800/80" />
        <div className="h-32 rounded-2xl bg-slate-800/50 border border-slate-800/80" />
        <div className="h-32 rounded-2xl bg-slate-800/50 border border-slate-800/80" />
      </div>
      <div className="h-72 rounded-2xl bg-slate-800/40 border border-slate-800/80" />
    </div>
  );
}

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
  const [isQuickFocusOpen, setIsQuickFocusOpen] = useState(false);
  const [focusContext, setFocusContext] = useState({ title: '', section: 'Work' });
  const [ritualModalState, setRitualModalState] = useState({ open: false, mode: 'morning' });
  const [isWeeklyReviewOpen, setIsWeeklyReviewOpen] = useState(false);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);

  // Global Quick Mood Check-in Modal
  const [isQuickMoodOpen, setIsQuickMoodOpen] = useState(false);
  const [quickMoodDate, setQuickMoodDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [quickMoodSlot, setQuickMoodSlot] = useState('morning');

  const hasAnyGlobalModalOpen =
    isBackupOpen ||
    isAccountOpen ||
    isCommandOpen ||
    isQuickEventOpen ||
    isQuickGoalOpen ||
    isQuickNoteOpen ||
    isQuickFocusOpen ||
    ritualModalState.open ||
    isWeeklyReviewOpen ||
    isAssistantOpen ||
    isQuickMoodOpen;

  // Global shortcuts: Cmd/Ctrl + K (Command Palette), 'M' (Mood check-in), 'G' then 'A' (Loom Assistant)
  const gChordTimerRef = useRef(null);
  const gChordActiveRef = useRef(false);

  useEffect(() => {
    const clearGChord = () => {
      gChordActiveRef.current = false;
      if (gChordTimerRef.current) {
        window.clearTimeout(gChordTimerRef.current);
        gChordTimerRef.current = null;
      }
    };

    const handleGlobalKeyDown = (e) => {
      if (!currentUser?.email) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        clearGChord();
        setIsCommandOpen((prev) => !prev);
        return;
      }
      const tag = (e.target?.tagName || '').toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        e.target?.isContentEditable ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'g' && !hasAnyGlobalModalOpen && !document.querySelector('[role="dialog"]')) {
        gChordActiveRef.current = true;
        if (gChordTimerRef.current) window.clearTimeout(gChordTimerRef.current);
        gChordTimerRef.current = window.setTimeout(() => {
          gChordActiveRef.current = false;
          gChordTimerRef.current = null;
        }, 900);
        return;
      }
      if (key === 'a' && gChordActiveRef.current && !hasAnyGlobalModalOpen && !document.querySelector('[role="dialog"]')) {
        e.preventDefault();
        clearGChord();
        setIsAssistantOpen(true);
        return;
      }
      clearGChord();
      if (key === 'm' && !hasAnyGlobalModalOpen && !document.querySelector('[role="dialog"]')) {
        e.preventDefault();
        const targetDate = format(new Date(), 'yyyy-MM-dd');
        setQuickMoodDate(targetDate);
        setQuickMoodSlot(getDefaultMoodSlot(userData?.moods || [], targetDate));
        setIsQuickMoodOpen(true);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      clearGChord();
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [currentUser?.email, userData?.moods, hasAnyGlobalModalOpen]);

  const setActiveTab = (tab) => {
    if (!VALID_TABS.has(tab)) return;
    runWithViewTransition(() => setActiveTabState(tab));
    if (window.location.hash !== `#${tab}`) {
      window.history.pushState(null, '', `#${tab}`);
    }
  };

  // Load / Reload user data
  const loadData = useCallback(() => {
    if (currentUser?.email) {
      const data = getUserData(currentUser.email) || ensureUserData(currentUser.email, currentUser.isDemo, currentUser.name);
      setUserData(data);
    } else {
      setUserData(null);
    }
  }, [currentUser?.email, currentUser?.isDemo, currentUser?.name]);

  useEffect(() => {
    let cancelled = false;
    loadData();

    // Hydrate / migrate user data from IndexedDB for large-capacity storage
    if (currentUser?.email) {
      hydrateUserData(currentUser.email).then((hydrated) => {
        if (!cancelled && hydrated) setUserData(hydrated);
      }).catch(() => {});
    }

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

    // Sync auth and user data across browser tabs (localStorage + BroadcastChannel)
    const handleStorageEvent = (e) => {
      if (e.key === 'organizer_active_user' || e.key === null) {
        setCurrentUser(getCurrentUser());
      } else if (currentUser?.email && e.key === getStorageKey(currentUser.email)) {
        invalidateUserCache(currentUser.email);
        loadData();
      }
    };

    const unsubscribeBroadcast = subscribeCrossTabDataSync((email) => {
      if (currentUser?.email && email === currentUser.email) {
        hydrateUserData(email).then((hydrated) => {
          if (cancelled) return;
          if (hydrated) setUserData(hydrated);
          else loadData();
        }).catch(() => {
          if (!cancelled) loadData();
        });
      }
    });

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
      cancelled = true;
      unsubscribeBroadcast();
      window.removeEventListener('organizerAuthChanged', handleAuthChange);
      window.removeEventListener('organizerDataChanged', handleDataChange);
      window.removeEventListener('storage', handleStorageEvent);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [currentUser?.email, loadData]);

  // Optional browser notification check every 15 minutes when opted in
  useEffect(() => {
    if (!currentUser?.email || !userData?.settings?.browserNotifications) return;
    const check = () => sendBrowserNotificationIfDue(userData, t);
    check();
    const id = window.setInterval(check, 15 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [currentUser?.email, userData, t]);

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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-sky-500 selection:text-white relative">
      <SolarAmbientLayer />
      <div className="relative z-10 flex flex-col min-h-screen">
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
        onOpenAssistant={() => setIsAssistantOpen(true)}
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
      <main key={activeTab} className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 md:pb-6 animate-view-enter">
        <Suspense fallback={<ViewSkeleton />}>
        {activeTab === 'dashboard' && (
          <DashboardView
            userData={userData}
            currentUser={currentUser}
            onOpenMoodCheckIn={handleOpenMoodCheckIn}
            onOpenRitual={(mode) => setRitualModalState({ open: true, mode })}
            onOpenWeeklyReview={() => setIsWeeklyReviewOpen(true)}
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
            settings={userData?.settings || {}}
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
            settings={userData?.settings || {}}
            onOpenWeeklyReview={() => setIsWeeklyReviewOpen(true)}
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
        </Suspense>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-950 py-4 pb-24 md:pb-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>{t('app.footerLeft')}</span>
          <span>{t('app.footerRight')}</span>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onQuickMood={() => handleOpenMoodCheckIn(format(new Date(), 'yyyy-MM-dd'))}
      />

      {/* Subtle Corner Loom Assistant Trigger */}
      <button
        type="button"
        onClick={() => setIsAssistantOpen(true)}
        aria-label={t('assistant.trigger')}
        title={`${t('assistant.title')} (G → A / Cmd+K)`}
        className="loom-glass fixed bottom-20 md:bottom-5 right-4 sm:right-5 z-30 inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold text-sky-300 hover:text-white shadow-xl hover:scale-[1.03] active:scale-95 transition"
      >
        <Sparkles className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">{t('assistant.trigger')}</span>
      </button>

      {/* Lazy-mounted Modals */}
      <Suspense fallback={null}>
        {isQuickMoodOpen && (
          <MoodCheckInModal
            isOpen={isQuickMoodOpen}
            onClose={() => setIsQuickMoodOpen(false)}
            defaultDate={quickMoodDate}
            defaultSlot={quickMoodSlot}
            moods={userData?.moods || []}
            userEmail={currentUser.email}
          />
        )}

        {isBackupOpen && (
          <BackupModal
            isOpen={isBackupOpen}
            onClose={() => setIsBackupOpen(false)}
            userEmail={currentUser.email}
            userData={userData}
          />
        )}

        {isAccountOpen && (
          <AccountModal
            isOpen={isAccountOpen}
            onClose={() => setIsAccountOpen(false)}
            currentUser={currentUser}
            userData={userData}
          />
        )}

        {isCommandOpen && (
          <CommandPalette
            isOpen={isCommandOpen}
            onClose={() => setIsCommandOpen(false)}
            userData={userData}
            setActiveTab={setActiveTab}
            onOpenMoodCheckIn={() => handleOpenMoodCheckIn(format(new Date(), 'yyyy-MM-dd'))}
            onOpenQuickEvent={() => setIsQuickEventOpen(true)}
            onOpenQuickGoal={() => setIsQuickGoalOpen(true)}
            onOpenQuickNote={() => setIsQuickNoteOpen(true)}
            onOpenFocusTimer={() => {
              setFocusContext({ title: '', section: 'Work' });
              setIsQuickFocusOpen(true);
            }}
            onOpenRitual={(mode) => setRitualModalState({ open: true, mode })}
            onOpenWeeklyReview={() => setIsWeeklyReviewOpen(true)}
            onOpenAssistant={() => setIsAssistantOpen(true)}
          />
        )}

        {isQuickFocusOpen && (
          <FocusTimerModal
            isOpen={isQuickFocusOpen}
            onClose={() => setIsQuickFocusOpen(false)}
            goalTitle={focusContext.title}
            section={focusContext.section}
            userEmail={currentUser.email}
          />
        )}

        {ritualModalState.open && (
          <RitualModeModal
            isOpen={ritualModalState.open}
            onClose={() => setRitualModalState((prev) => ({ ...prev, open: false }))}
            initialMode={ritualModalState.mode}
            userData={userData}
            userEmail={currentUser.email}
          />
        )}

        {isWeeklyReviewOpen && (
          <WeeklyReviewModal
            isOpen={isWeeklyReviewOpen}
            onClose={() => setIsWeeklyReviewOpen(false)}
            userData={userData}
            userEmail={currentUser.email}
          />
        )}

        {isAssistantOpen && (
          <LoomAssistantPanel
            isOpen={isAssistantOpen}
            onClose={() => setIsAssistantOpen(false)}
            userData={userData}
            userEmail={currentUser.email}
            onStartPomodoro={(ctx) => {
              setFocusContext({ title: ctx?.title || '', section: ctx?.section || 'Work' });
              setIsQuickFocusOpen(true);
            }}
            onOpenRitual={(mode) => setRitualModalState({ open: true, mode })}
            onOpenWeeklyReview={() => setIsWeeklyReviewOpen(true)}
            onOpenSettings={() => setIsAccountOpen(true)}
          />
        )}

        {isQuickEventOpen && (
          <EventModal
            isOpen={isQuickEventOpen}
            onClose={() => setIsQuickEventOpen(false)}
            selectedDate={format(new Date(), 'yyyy-MM-dd')}
            userEmail={currentUser.email}
          />
        )}
        {isQuickGoalOpen && (
          <GoalModal
            isOpen={isQuickGoalOpen}
            onClose={() => setIsQuickGoalOpen(false)}
            userEmail={currentUser.email}
          />
        )}
        {isQuickNoteOpen && (
          <NoteModal
            isOpen={isQuickNoteOpen}
            onClose={() => setIsQuickNoteOpen(false)}
            userEmail={currentUser.email}
          />
        )}
      </Suspense>
      </div>
    </div>
  );
}

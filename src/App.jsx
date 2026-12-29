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
  subscribeCrossTabDataSync,
} from './services/storage';
import { getDayCalendarInfo } from './data/calendarHolidays.js';
import { sendBrowserNotificationIfDue } from './services/reminderUtils.js';
import { createChordHandler } from './services/shortcuts.js';
import { format } from 'date-fns';
import { Plus, Sparkles } from 'lucide-react';
import { useLanguage } from './i18n/LanguageContext.jsx';
import { capitalizeFirst, getDefaultMoodSlot } from './utils/formatters.js';
import SolarAmbientLayer from './components/dashboard/SolarAmbientLayer.jsx';
import { runWithViewTransition } from './components/common/ViewTransition.js';

// Lazy-loaded 5 top-level modules
const TodayView = lazy(() => import('./components/today/TodayView'));
const CalendarView = lazy(() => import('./components/calendar/CalendarView'));
const JournalHubView = lazy(() => import('./components/journal/JournalHubView'));
const InsightsHubView = lazy(() => import('./components/insights/InsightsHubView'));
const GoalsHubView = lazy(() => import('./components/goals/GoalsHubView'));

// Lazy-loaded global modals & drawers
const BackupModal = lazy(() => import('./components/settings/BackupModal'));
const AccountModal = lazy(() => import('./components/settings/AccountModal'));
const MoodCheckInModal = lazy(() => import('./components/mood/MoodCheckInModal'));
const CommandPalette = lazy(() => import('./components/common/CommandPalette'));
const QuickCaptureModal = lazy(() => import('./components/common/QuickCaptureModal'));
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

const VALID_TABS = new Set(['today', 'calendar', 'journal', 'insights', 'goals']);

function resolveRoute(rawHash) {
  const hash = String(rawHash || '').replace(/^#/, '');
  if (VALID_TABS.has(hash)) return { tab: hash, subTab: null };
  // Preserve backward compatibility for legacy bookmarks / links
  if (hash === 'dashboard') return { tab: 'today', subTab: null };
  if (hash === 'notes') return { tab: 'journal', subTab: 'notes' };
  if (hash === 'media') return { tab: 'journal', subTab: 'media' };
  if (hash === 'stats') return { tab: 'insights', subTab: 'analytics' };
  if (hash === 'mood') return { tab: 'insights', subTab: 'moodLog' };
  if (hash === 'sections') return { tab: 'goals', subTab: 'areas' };
  return { tab: 'today', subTab: null };
}

export default function App() {
  const { t, lang, dateLocale } = useLanguage();
  const [currentUser, setCurrentUser] = useState(getCurrentUser());
  const [userData, setUserData] = useState(null);
  const initialRoute = resolveRoute(window.location.hash);
  const [activeTab, setActiveTabState] = useState(initialRoute.tab);
  const [journalSubTab, setJournalSubTab] = useState(
    initialRoute.tab === 'journal' && initialRoute.subTab ? initialRoute.subTab : 'notes'
  );
  const [insightsSubTab, setInsightsSubTab] = useState(
    initialRoute.tab === 'insights' && initialRoute.subTab ? initialRoute.subTab : 'analytics'
  );
  const [goalsSubTab, setGoalsSubTab] = useState(
    initialRoute.tab === 'goals' && initialRoute.subTab ? initialRoute.subTab : 'goals'
  );

  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isQuickCaptureOpen, setIsQuickCaptureOpen] = useState(false);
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
    isQuickCaptureOpen ||
    isQuickEventOpen ||
    isQuickGoalOpen ||
    isQuickNoteOpen ||
    isQuickFocusOpen ||
    ritualModalState.open ||
    isWeeklyReviewOpen ||
    isAssistantOpen ||
    isQuickMoodOpen;

  const setActiveTab = useCallback((rawTab) => {
    const { tab, subTab } = resolveRoute(rawTab);
    if (tab === 'journal' && subTab) setJournalSubTab(subTab);
    if (tab === 'insights' && subTab) setInsightsSubTab(subTab);
    if (tab === 'goals' && subTab) setGoalsSubTab(subTab);
    runWithViewTransition(() => setActiveTabState(tab));
    if (window.location.hash !== `#${tab}`) {
      window.history.pushState(null, '', `#${tab}`);
    }
  }, []);

  const openQuickMoodNow = useCallback(() => {
    const targetDate = format(new Date(), 'yyyy-MM-dd');
    setQuickMoodDate(targetDate);
    setQuickMoodSlot(getDefaultMoodSlot(userData?.moods || [], targetDate));
    setIsQuickMoodOpen(true);
  }, [userData?.moods]);

  // Global shortcuts: Cmd/Ctrl + K (Command Palette), Cmd/Ctrl + J (Quick Capture),
  // G + T/C/J/I/G (5-module navigation), G + A (Loom Assistant), M (Quick Mood)
  const chordRef = useRef(null);
  useEffect(() => {
    chordRef.current = createChordHandler({
      onNavigate: setActiveTab,
      onOpenAssistant: () => setIsAssistantOpen(true),
      onQuickMood: openQuickMoodNow,
    });
    return () => chordRef.current?.reset();
  }, [setActiveTab, openQuickMoodNow]);

  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if (!currentUser?.email) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        chordRef.current?.reset();
        setIsCommandOpen((prev) => !prev);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        chordRef.current?.reset();
        setIsQuickCaptureOpen((prev) => !prev);
        return;
      }
      const blocked = hasAnyGlobalModalOpen || Boolean(document.querySelector('[role="dialog"]'));
      chordRef.current?.handleKeyDown(e, blocked);
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [currentUser?.email, hasAnyGlobalModalOpen]);

  // Load / Reload user data
  const loadData = useCallback(() => {
    if (currentUser?.email) {
      const data =
        getUserData(currentUser.email) ||
        ensureUserData(currentUser.email, currentUser.isDemo, currentUser.name);
      setUserData(data);
    } else {
      setUserData(null);
    }
  }, [currentUser?.email, currentUser?.isDemo, currentUser?.name]);

  useEffect(() => {
    let cancelled = false;
    loadData();

    if (currentUser?.email) {
      hydrateUserData(currentUser.email)
        .then((hydrated) => {
          if (!cancelled && hydrated) setUserData(hydrated);
        })
        .catch(() => {});
    }

    const handleAuthChange = (e) => setCurrentUser(e.detail?.user || null);
    const handleDataChange = (e) => {
      if (currentUser?.email && (!e.detail?.email || e.detail.email === currentUser.email)) {
        loadData();
      }
    };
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
        hydrateUserData(email)
          .then((hydrated) => {
            if (cancelled) return;
            if (hydrated) setUserData(hydrated);
            else loadData();
          })
          .catch(() => {
            if (!cancelled) loadData();
          });
      }
    });
    const handleHashChange = () => {
      const { tab, subTab } = resolveRoute(window.location.hash);
      setActiveTabState(tab);
      if (tab === 'journal' && subTab) setJournalSubTab(subTab);
      if (tab === 'insights' && subTab) setInsightsSubTab(subTab);
      if (tab === 'goals' && subTab) setGoalsSubTab(subTab);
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

  useEffect(() => {
    if (!currentUser?.email || !userData?.settings?.browserNotifications) return;
    const check = () => sendBrowserNotificationIfDue(userData, t);
    check();
    const id = window.setInterval(check, 15 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [currentUser?.email, userData, t]);

  const todayInfo = getDayCalendarInfo(new Date(), lang);

  const handleOpenMoodCheckIn = (dateStr, slot) => {
    const targetDate = dateStr || format(new Date(), 'yyyy-MM-dd');
    const resolvedSlot = slot || getDefaultMoodSlot(userData?.moods || [], targetDate);
    setQuickMoodDate(targetDate);
    setQuickMoodSlot(resolvedSlot);
    setIsQuickMoodOpen(true);
  };

  if (!currentUser) {
    return <LoginModal onLoginSuccess={(user) => setCurrentUser(user)} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row selection:bg-sky-500 selection:text-white relative">
      <SolarAmbientLayer />

      {/* Desktop Left Sidebar & Mobile Top Bar */}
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
        onOpenQuickCapture={() => setIsQuickCaptureOpen(true)}
      />

      {/* Right Content Shell */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Subheader: Compact Context Bar on non-Today views */}
        {activeTab !== 'today' && (
          <div className="bg-slate-900/50 border-b border-slate-800/80 px-4 sm:px-6 lg:px-8 py-2">
            <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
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
              <span className="text-[11px] text-slate-500 hidden sm:inline">
                {t('app.dataBadge')}
              </span>
            </div>
          </div>
        )}

        {/* Main Content Body */}
        <main
          key={activeTab}
          className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 md:pb-8 animate-view-enter"
        >
          <Suspense fallback={<ViewSkeleton />}>
            {activeTab === 'today' && (
              <TodayView
                userData={userData}
                currentUser={currentUser}
                userEmail={currentUser.email}
                onOpenMoodCheckIn={handleOpenMoodCheckIn}
                onOpenRitual={(mode) => setRitualModalState({ open: true, mode })}
                onStartPomodoro={(ctx) => {
                  setFocusContext({ title: ctx?.title || '', section: ctx?.section || 'Work' });
                  setIsQuickFocusOpen(true);
                }}
                onOpenQuickCapture={() => setIsQuickCaptureOpen(true)}
                onOpenQuickEvent={() => setIsQuickEventOpen(true)}
                setActiveTab={setActiveTab}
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

            {activeTab === 'journal' && (
              <JournalHubView
                notes={userData?.notes || []}
                moods={userData?.moods || []}
                media={userData?.media || []}
                userEmail={currentUser.email}
                initialSubTab={journalSubTab}
              />
            )}

            {activeTab === 'insights' && (
              <InsightsHubView
                moods={userData?.moods || []}
                events={userData?.events || []}
                goals={userData?.goals || []}
                notes={userData?.notes || []}
                media={userData?.media || []}
                habits={userData?.habits || []}
                settings={userData?.settings || {}}
                userEmail={currentUser.email}
                onOpenWeeklyReview={() => setIsWeeklyReviewOpen(true)}
                initialSubTab={insightsSubTab}
              />
            )}

            {activeTab === 'goals' && (
              <GoalsHubView
                goals={userData?.goals || []}
                events={userData?.events || []}
                notes={userData?.notes || []}
                media={userData?.media || []}
                userEmail={currentUser.email}
                initialSubTab={goalsSubTab}
              />
            )}
          </Suspense>
        </main>

        {/* Footer */}
        <footer className="border-t border-slate-800/80 bg-slate-950/60 py-3.5 pb-24 md:pb-3.5 px-4 sm:px-6 lg:px-8 text-xs text-slate-500">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>{t('app.footerLeft')}</span>
            <span>{t('app.footerRight')}</span>
          </div>
        </footer>
      </div>

      {/* Mobile 5-Module Bottom Navigation Bar */}
      <MobileBottomNav activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Floating Quick Capture (+) & Loom Assistant Corner Controls */}
      <div className="fixed bottom-20 md:bottom-5 right-4 sm:right-5 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setIsQuickCaptureOpen(true)}
          aria-label={t('ia.quickCaptureTitle')}
          title={`${t('ia.quickCaptureTitle')} (Cmd/Ctrl + J)`}
          className="w-10 h-10 rounded-full bg-sky-600 hover:bg-sky-500 text-white shadow-xl flex items-center justify-center hover:scale-[1.05] active:scale-95 transition"
        >
          <Plus className="w-5 h-5" strokeWidth={2.4} />
        </button>
        <button
          type="button"
          onClick={() => setIsAssistantOpen(true)}
          aria-label={t('assistant.trigger')}
          title={`${t('assistant.title')} (G → A / Cmd+K)`}
          className="loom-glass inline-flex items-center gap-1.5 px-3 py-2.5 rounded-full text-xs font-semibold text-sky-300 hover:text-white shadow-xl hover:scale-[1.03] active:scale-95 transition"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t('assistant.trigger')}</span>
        </button>
      </div>

      {/* Lazy-mounted Modals */}
      <Suspense fallback={null}>
        {isQuickCaptureOpen && (
          <QuickCaptureModal
            isOpen={isQuickCaptureOpen}
            onClose={() => setIsQuickCaptureOpen(false)}
            userData={userData}
            userEmail={currentUser.email}
          />
        )}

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
            onOpenQuickCapture={() => setIsQuickCaptureOpen(true)}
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
  );
}

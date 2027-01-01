import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import LeftRail from './components/layout/LeftRail';
import RightInspector from './components/layout/RightInspector';
import WorkspaceShell from './components/layout/WorkspaceShell';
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
import { createChordHandler } from './services/shortcuts.ts';
import { format } from 'date-fns';
import { Plus } from 'lucide-react';
import { useLanguage } from './i18n/LanguageContext.jsx';
import { useWorkspace } from './contexts/WorkspaceContext.jsx';
import { capitalizeFirst, getDefaultMoodSlot } from './utils/formatters.js';
import { runWithViewTransition } from './components/common/ViewTransition.js';

// Lazy-loaded 5 top-level modules
const TodayView = lazy(() => import('./components/today/TodayView'));
const CalendarView = lazy(() => import('./components/calendar/CalendarView'));
const JournalHubView = lazy(() => import('./components/journal/JournalHubView'));
const InsightsHubView = lazy(() => import('./components/insights/InsightsHubView'));
const GoalsHubView = lazy(() => import('./components/goals/GoalsHubView'));

// Lazy-loaded global modals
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

function ViewSkeleton() {
  return (
    <div className="px-5 sm:px-8 py-6 space-y-4 animate-pulse" aria-busy="true" aria-label="Loading view">
      <div className="h-7 w-48 rounded-lg bg-slate-800/70" />
      <div className="h-px bg-slate-800" />
      <div className="space-y-2">
        <div className="h-12 rounded-lg bg-slate-800/40" />
        <div className="h-12 rounded-lg bg-slate-800/40" />
        <div className="h-12 rounded-lg bg-slate-800/40" />
      </div>
    </div>
  );
}

const VALID_TABS = new Set(['today', 'calendar', 'journal', 'insights', 'goals']);

function resolveRoute(rawHash) {
  const hash = String(rawHash || '').replace(/^#/, '');
  if (VALID_TABS.has(hash)) return { tab: hash, subTab: null };
  // Backward compatibility for legacy bookmarks / links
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
  const { openAssistantInspector } = useWorkspace();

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
  const [editingEvent, setEditingEvent] = useState(null);
  const [editingOccurrenceDate, setEditingOccurrenceDate] = useState(null);
  const [isQuickGoalOpen, setIsQuickGoalOpen] = useState(false);
  const [isQuickNoteOpen, setIsQuickNoteOpen] = useState(false);
  const [isQuickFocusOpen, setIsQuickFocusOpen] = useState(false);
  const [focusMounted, setFocusMounted] = useState(false);
  const [focusContext, setFocusContext] = useState({ title: '', section: 'Work' });
  const [ritualModalState, setRitualModalState] = useState({ open: false, mode: 'morning' });
  const [isWeeklyReviewOpen, setIsWeeklyReviewOpen] = useState(false);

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

  const moodsRef = useRef(userData?.moods);
  moodsRef.current = userData?.moods;

  const openQuickMoodNow = useCallback(() => {
    const targetDate = format(new Date(), 'yyyy-MM-dd');
    setQuickMoodDate(targetDate);
    setQuickMoodSlot(getDefaultMoodSlot(moodsRef.current || [], targetDate));
    setIsQuickMoodOpen(true);
  }, []);

  const blockedRef = useRef(hasAnyGlobalModalOpen);
  blockedRef.current = hasAnyGlobalModalOpen;

  const startPomodoro = useCallback((ctx) => {
    setFocusContext({ title: ctx?.title || '', section: ctx?.section || 'Work' });
    setFocusMounted(true);
    setIsQuickFocusOpen(true);
  }, []);

  // Global shortcuts: Cmd/Ctrl + K (Command Palette), Cmd/Ctrl + J (Quick Capture),
  // G + T/C/J/I/G (5-module navigation), G + A (Assistant in Right Inspector), M (Quick Mood)
  const chordRef = useRef(null);
  useEffect(() => {
    chordRef.current = createChordHandler({
      onNavigate: setActiveTab,
      onOpenAssistant: openAssistantInspector,
      onQuickMood: openQuickMoodNow,
    });
    return () => chordRef.current?.reset();
  }, [setActiveTab, openAssistantInspector, openQuickMoodNow]);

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
      const hasVisibleDialog = Array.from(document.querySelectorAll('[role="dialog"]')).some(
        (el) => el instanceof HTMLElement && el.getClientRects().length > 0
      );
      const blocked = blockedRef.current || hasVisibleDialog;
      chordRef.current?.handleKeyDown(e, blocked);
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [currentUser?.email]);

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

  const viewTitles = {
    today: t('ia.navToday'),
    calendar: t('ia.navCalendar'),
    journal: t('ia.navJournal'),
    insights: t('ia.navInsights'),
    goals: t('ia.navGoals'),
  };

  const dateBreadcrumb = (
    <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
      <span className="font-mono tabular-nums truncate">
        {capitalizeFirst(format(new Date(), 'EEEE d MMMM', { locale: dateLocale }))}
      </span>
      {todayInfo.nameDay && (
        <span className="text-slate-500 truncate hidden 2xl:inline">
          · {todayInfo.nameDay}
        </span>
      )}
      {todayInfo.holiday && (
        <span className="text-red-400 font-medium truncate">
          · {todayInfo.holiday}
        </span>
      )}
    </div>
  );

  const primaryAction =
    activeTab === 'today' || activeTab === 'calendar' ? (
      <button
        type="button"
        onClick={() => {
          setEditingEvent(null);
          setEditingOccurrenceDate(null);
          setIsQuickEventOpen(true);
        }}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-white text-xs font-semibold transition whitespace-nowrap shadow-sm shadow-sky-500/20"
      >
        <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
        <span className="hidden sm:inline">{t('calendar.newEvent')}</span>
      </button>
    ) : null;

  return (
    <>
      <WorkspaceShell
        viewTitle={viewTitles[activeTab] || t('app.title')}
        headerCenter={dateBreadcrumb}
        primaryAction={primaryAction}
        onOpenQuickCapture={() => setIsQuickCaptureOpen(true)}
        onReopenFocus={() => setIsQuickFocusOpen(true)}
        leftRail={
          <LeftRail
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            currentUser={currentUser}
            userData={userData}
            onOpenMoodCheckIn={handleOpenMoodCheckIn}
            onOpenBackup={() => setIsBackupOpen(true)}
            onOpenAccount={() => setIsAccountOpen(true)}
            onOpenCommandPalette={() => setIsCommandOpen(true)}
            onOpenQuickCapture={() => setIsQuickCaptureOpen(true)}
          />
        }
        rightInspector={
          <RightInspector
            userData={userData}
            userEmail={currentUser.email}
            onStartPomodoro={startPomodoro}
            onOpenMoodCheckIn={handleOpenMoodCheckIn}
            onOpenEditEvent={(ev) => {
              const master = ev?.originalEvent || ev;
              setEditingEvent(master);
              setEditingOccurrenceDate(
                master?.recurrence && master.recurrence !== 'none' ? ev?.date || master?.date || null : null
              );
              setIsQuickEventOpen(true);
            }}
            onOpenRitual={(mode) => setRitualModalState({ open: true, mode })}
            onOpenWeeklyReview={() => setIsWeeklyReviewOpen(true)}
            onOpenSettings={() => setIsAccountOpen(true)}
          />
        }
      >
        <div key={activeTab} className="animate-view-enter">
          <Suspense fallback={<ViewSkeleton />}>
            {activeTab === 'today' && (
              <TodayView
                userData={userData}
                currentUser={currentUser}
                userEmail={currentUser.email}
                onOpenRitual={(mode) => setRitualModalState({ open: true, mode })}
                onStartPomodoro={startPomodoro}
                onOpenQuickEvent={() => {
                  setEditingEvent(null);
                  setEditingOccurrenceDate(null);
                  setIsQuickEventOpen(true);
                }}
                setActiveTab={setActiveTab}
              />
            )}

            {activeTab === 'calendar' && (
              <div className="px-4 sm:px-6 py-5">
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
              </div>
            )}

            {activeTab === 'journal' && (
              <div className="px-5 sm:px-8 py-5">
                <JournalHubView
                  notes={userData?.notes || []}
                  moods={userData?.moods || []}
                  media={userData?.media || []}
                  userEmail={currentUser.email}
                  initialSubTab={journalSubTab}
                />
              </div>
            )}

            {activeTab === 'insights' && (
              <div className="px-5 sm:px-8 py-5">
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
              </div>
            )}

            {activeTab === 'goals' && (
              <div className="px-5 sm:px-8 py-5">
                <GoalsHubView
                  goals={userData?.goals || []}
                  events={userData?.events || []}
                  notes={userData?.notes || []}
                  media={userData?.media || []}
                  userEmail={currentUser.email}
                  onStartPomodoro={startPomodoro}
                  initialSubTab={goalsSubTab}
                />
              </div>
            )}
          </Suspense>
        </div>
      </WorkspaceShell>

      {/* Mobile / Tablet 5-Module Bottom Navigation Bar (< lg) */}
      <MobileBottomNav activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Lazy-mounted Global Modals */}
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
            onOpenQuickEvent={() => {
              setEditingEvent(null);
              setEditingOccurrenceDate(null);
              setIsQuickEventOpen(true);
            }}
            onOpenQuickGoal={() => setIsQuickGoalOpen(true)}
            onOpenQuickNote={() => setIsQuickNoteOpen(true)}
            onOpenQuickCapture={() => setIsQuickCaptureOpen(true)}
            onOpenFocusTimer={() => startPomodoro({ title: '', section: 'Work' })}
            onOpenRitual={(mode) => setRitualModalState({ open: true, mode })}
            onOpenWeeklyReview={() => setIsWeeklyReviewOpen(true)}
            onOpenAssistant={openAssistantInspector}
          />
        )}

        {/* Keep FocusTimerModal mounted once started so the 2px top progress bar ticks across views */}
        {focusMounted && (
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

        {isQuickEventOpen && (
          <EventModal
            isOpen={isQuickEventOpen}
            onClose={() => {
              setIsQuickEventOpen(false);
              setEditingEvent(null);
              setEditingOccurrenceDate(null);
            }}
            selectedDate={editingOccurrenceDate || editingEvent?.date || format(new Date(), 'yyyy-MM-dd')}
            existingEvent={editingEvent}
            occurrenceDate={editingOccurrenceDate}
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
    </>
  );
}

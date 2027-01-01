export type LifeSectionId = 'Work' | 'Health' | 'Activities' | 'Hobbies' | 'Production';
export type MoodSlot = 'morning' | 'afternoon' | 'evening';
export type GoalPeriod = 'weekly' | 'monthly' | 'yearly';
export type RecurrenceRule = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export type EnergyTag = 'draining' | 'neutral' | 'energizing';
export type SolarCityKey = 'stockholm' | 'gothenburg' | 'malmo' | 'umea';
export type SolarPhase = 'morning' | 'afternoon' | 'dusk' | 'night';
export type AIProviderId = 'local' | 'gemini' | 'openai';

export interface UserProfile {
  email: string;
  name: string;
  isDemo?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  startTime?: string;
  endTime?: string;
  section?: LifeSectionId;
  description?: string;
  energy?: EnergyTag;
  recurrence?: RecurrenceRule;
  recurrenceEnd?: string;
  excludedDates?: string[];
  isRecurringInstance?: boolean;
  external?: boolean;
  sourceFeedId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MoodEntry {
  id: string;
  date: string;
  slot: MoodSlot;
  score: 1 | 2 | 3 | 4 | 5;
  activities?: string[];
  note?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface GoalMilestone {
  id: string;
  title: string;
  done: boolean;
}

export interface Goal {
  id: string;
  title: string;
  section?: LifeSectionId;
  period?: GoalPeriod;
  targetDate?: string;
  progress?: number;
  completed?: boolean;
  notes?: string;
  milestones?: GoalMilestone[];
  createdAt?: string;
  updatedAt?: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  date?: string;
  section?: LifeSectionId;
  isCapsule?: boolean;
  unlockDate?: string;
  tags?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface MediaItem {
  id: string;
  title?: string;
  date?: string;
  section?: LifeSectionId;
  dataUrl: string;
  thumbnailUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Habit {
  id: string;
  title: string;
  section?: LifeSectionId;
  completedDates: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CalendarFeed {
  id: string;
  name: string;
  url: string;
  section?: LifeSectionId;
  lastSyncedAt?: string;
  lastEventCount?: number;
}

export interface ReminderHours {
  morning: number;
  afternoon: number;
  evening: number;
}

export interface UserSettings {
  theme?: 'dark' | 'light';
  defaultCalendarView?: 'month' | 'week' | 'day';
  solarCity?: SolarCityKey;
  energyCapacity?: number;
  reminderHours?: ReminderHours;
  browserNotifications?: boolean;
  dailyFocus?: Record<string, string>;
}

export interface UserData {
  user: UserProfile;
  events: CalendarEvent[];
  moods: MoodEntry[];
  goals: Goal[];
  notes: Note[];
  media: MediaItem[];
  habits: Habit[];
  calendarFeeds: CalendarFeed[];
  settings: UserSettings;
  _meta?: {
    updatedAt?: string;
  };
}

export interface EncryptedPayload {
  encrypted: true;
  alg: 'AES-GCM-PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

export interface SyncEnvelope {
  version: number;
  updatedAt: string;
  payload: EncryptedPayload;
}

export interface EnergyBudgetSummary {
  date?: string;
  drainingCount: number;
  neutralCount: number;
  energizingCount: number;
  drainingHours: number;
  energizingHours: number;
  totalHours: number;
  capacity: number;
  loadRatio: number;
  netBalance: number;
  isOverloaded: boolean;
  status: 'light' | 'balanced' | 'high' | 'overloaded';
}

export interface OnDeviceInsight {
  id: string;
  kind: 'tag_mood' | 'tag_evening' | 'pomodoro_window' | 'energy_overload' | 'habit_boost';
  impact: number;
  sampleSize: number;
  titleSv: string;
  titleEn: string;
  detailSv: string;
  detailEn: string;
}

export interface AIConfig {
  provider: AIProviderId;
  apiKey: string;
  endpoint: string;
  model: string;
}

export type TranslatorFn = (
  key: string,
  params?: Record<string, string | number | null | undefined> | null
) => string;

export type AssistantActionType =
  | 'create_event'
  | 'create_journal_note'
  | 'log_mood'
  | 'start_pomodoro'
  | 'reschedule_event'
  | 'open_ritual'
  | 'open_weekly_review';

export interface CreateEventActionPayload {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  section: LifeSectionId;
  energy: EnergyTag;
  description?: string;
}

export interface CreateJournalNoteActionPayload {
  title: string;
  date: string;
  section: LifeSectionId;
  content: string;
}

export interface LogMoodActionPayload {
  date: string;
  slot: MoodSlot;
  score: 1 | 2 | 3 | 4 | 5;
  activities: string[];
  note?: string;
}

export interface StartPomodoroActionPayload {
  title: string;
  section: LifeSectionId;
  durationMinutes: number;
}

export interface RescheduleEventActionPayload {
  eventId: string;
  eventTitle?: string;
  fromDate?: string;
  toDate: string;
  reason?: string;
}

export interface OpenRitualActionPayload {
  mode: 'morning' | 'evening';
}

export interface OpenWeeklyReviewActionPayload {}

export type ProposedAssistantAction =
  | { id: string; type: 'create_event'; label: string; payload: CreateEventActionPayload }
  | { id: string; type: 'create_journal_note'; label: string; payload: CreateJournalNoteActionPayload }
  | { id: string; type: 'log_mood'; label: string; payload: LogMoodActionPayload }
  | { id: string; type: 'start_pomodoro'; label: string; payload: StartPomodoroActionPayload }
  | { id: string; type: 'reschedule_event'; label: string; payload: RescheduleEventActionPayload }
  | { id: string; type: 'open_ritual'; label: string; payload: OpenRitualActionPayload }
  | { id: string; type: 'open_weekly_review'; label: string; payload: OpenWeeklyReviewActionPayload };

export interface ValidateProposedActionsOptions {
  todayStr?: string | null;
  knownEventIds?: Set<string> | null;
}

export interface AssistantAction {
  type: AssistantActionType | 'save_journal';
  label: string;
  payload?: Record<string, unknown>;
}

export interface AssistantResponse {
  text: string;
  proposedActions: ProposedAssistantAction[];
  mode?: AIProviderId;
}

export interface AssistantAdapter {
  id: AIProviderId;
  isMock: boolean;
  respond: (
    prompt: string,
    context: unknown,
    lang?: string,
    t?: TranslatorFn | null
  ) => Promise<AssistantResponse>;
}

export interface RitualSnapshot {
  todayStr: string;
  tomorrowStr: string;
  todayEvents: CalendarEvent[];
  topEvents: CalendarEvent[];
  energyBudget: EnergyBudgetSummary & { date: string; neutralHours: number };
  habits: Habit[];
  pendingHabits: Habit[];
  completedHabits: Habit[];
  rolloverCandidates: CalendarEvent[];
  todayMoods: MoodEntry[];
  focusIntention: string;
}

export interface WeeklyReviewTag {
  id: string;
  emoji: string;
  label: string;
  count: number;
}

export interface WeeklyReviewMarkdownInput {
  winText?: string;
  lessonText?: string;
  nextFocusText?: string;
}

export interface WeeklyReviewSummary {
  startStr: string;
  endStr: string;
  moodCount: number;
  avgMood: number | null;
  prevAvgMood: number | null;
  moodDelta: number | null;
  topTags: WeeklyReviewTag[];
  pomodoroCount: number;
  drainingEvents: number;
  energizingEvents: number;
  totalHabitCheckoffs: number;
  maxPossibleHabitCheckoffs: number;
  habitRatePct: number;
  activeGoalsCount: number;
  completedGoalsCount: number;
  totalGoalsCount: number;
  avgGoalProgress: number;
  formatMarkdown: (input?: WeeklyReviewMarkdownInput) => string;
}

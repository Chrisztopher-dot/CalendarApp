export type LifeSectionId = 'Work' | 'Health' | 'Activities' | 'Hobbies' | 'Production';
export type MoodSlot = 'morning' | 'afternoon' | 'evening';
export type GoalPeriod = 'weekly' | 'monthly' | 'yearly';
export type RecurrenceRule = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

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
  energy?: 'draining' | 'neutral' | 'energizing';
  recurrence?: RecurrenceRule;
  external?: boolean;
  feedId?: string;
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
}

export interface ReminderHours {
  morning: number;
  afternoon: number;
  evening: number;
}

export interface UserSettings {
  theme?: 'dark' | 'light';
  defaultCalendarView?: 'month' | 'week' | 'day';
  reminderHours?: ReminderHours;
  browserNotifications?: boolean;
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

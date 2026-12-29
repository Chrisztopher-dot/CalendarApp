import { format } from 'date-fns';

export const DEFAULT_REMINDER_HOURS = {
  morning: 6,
  afternoon: 12,
  evening: 18,
};

function clampHour(val, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(23, Math.floor(num)));
}

function padHour(h) {
  return `${String(h).padStart(2, '0')}:00`;
}

/**
 * Normalize customizable reminder hours ensuring valid 0..23 range.
 */
export function resolveReminderHours(settings) {
  const raw = settings?.reminderHours || {};
  const morning = clampHour(raw.morning, DEFAULT_REMINDER_HOURS.morning);
  const afternoon = clampHour(raw.afternoon, DEFAULT_REMINDER_HOURS.afternoon);
  const evening = clampHour(raw.evening, DEFAULT_REMINDER_HOURS.evening);
  return {
    morning,
    afternoon: Math.max(morning, afternoon),
    evening: Math.max(morning, afternoon, evening),
  };
}

/**
 * Calculates pending daily reminders:
 * 1. Missing mood check-ins for today (using customizable hours, default 06/12/18)
 * 2. Uncompleted goals due today or overdue
 */
export function getPendingReminders(userData, t, now = new Date()) {
  const todayStr = format(now, 'yyyy-MM-dd');
  const currentHour = now.getHours();
  const hours = resolveReminderHours(userData?.settings);
  const reminders = [];

  // 1. Mood Check-ins
  const todayMoods = (userData?.moods || []).filter((m) => m.date === todayStr);
  const loggedSlots = new Set(todayMoods.map((m) => m.slot));

  if (currentHour >= hours.morning && !loggedSlots.has('morning')) {
    reminders.push({
      id: `mood-morning-${todayStr}`,
      type: 'mood',
      slot: 'morning',
      title: t('notifications.moodMorningTitle'),
      desc: t('notifications.moodMorningDesc'),
      actionLabel: t('notifications.logMorningBtn'),
      timeLabel: `${padHour(hours.morning)} - ${padHour(hours.afternoon)}`,
      iconType: 'morning',
      urgency: currentHour >= hours.afternoon ? 'overdue' : 'due',
      actionType: 'openMood',
      actionPayload: { date: todayStr, slot: 'morning' },
    });
  }

  if (currentHour >= hours.afternoon && !loggedSlots.has('afternoon')) {
    reminders.push({
      id: `mood-afternoon-${todayStr}`,
      type: 'mood',
      slot: 'afternoon',
      title: t('notifications.moodAfternoonTitle'),
      desc: t('notifications.moodAfternoonDesc'),
      actionLabel: t('notifications.logAfternoonBtn'),
      timeLabel: `${padHour(hours.afternoon)} - ${padHour(hours.evening)}`,
      iconType: 'afternoon',
      urgency: currentHour >= hours.evening ? 'overdue' : 'due',
      actionType: 'openMood',
      actionPayload: { date: todayStr, slot: 'afternoon' },
    });
  }

  if (currentHour >= hours.evening && !loggedSlots.has('evening')) {
    reminders.push({
      id: `mood-evening-${todayStr}`,
      type: 'mood',
      slot: 'evening',
      title: t('notifications.moodEveningTitle'),
      desc: t('notifications.moodEveningDesc'),
      actionLabel: t('notifications.logEveningBtn'),
      timeLabel: `${padHour(hours.evening)} - 23:59`,
      iconType: 'evening',
      urgency: 'due',
      actionType: 'openMood',
      actionPayload: { date: todayStr, slot: 'evening' },
    });
  }

  // 2. Uncompleted Goals (Due today or Overdue)
  const goals = userData?.goals || [];
  goals.forEach((goal) => {
    if (!goal.completed && goal.targetDate) {
      if (goal.targetDate < todayStr) {
        reminders.push({
          id: `goal-overdue-${goal.id}`,
          type: 'goal',
          title: goal.title,
          desc: `${t('notifications.goalOverdueDesc')} (${goal.targetDate})`,
          actionLabel: t('notifications.viewGoalBtn'),
          timeLabel: goal.targetDate,
          iconType: 'goal-overdue',
          urgency: 'overdue',
          actionType: 'goToTab',
          actionPayload: { tab: 'goals', goalId: goal.id },
        });
      } else if (goal.targetDate === todayStr) {
        reminders.push({
          id: `goal-today-${goal.id}`,
          type: 'goal',
          title: goal.title,
          desc: t('notifications.goalDueTodayDesc'),
          actionLabel: t('notifications.viewGoalBtn'),
          timeLabel: t('calendar.today'),
          iconType: 'goal',
          urgency: 'due',
          actionType: 'goToTab',
          actionPayload: { tab: 'goals', goalId: goal.id },
        });
      }
    }
  });

  return {
    reminders,
    count: reminders.length,
  };
}

/**
 * Fires a deduplicated native browser Notification once per day per due mood reminder
 * when the user has opted in and granted Notification permission.
 */
export function sendBrowserNotificationIfDue(userData, t, now = new Date()) {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return 0;
  if (!userData?.settings?.browserNotifications) return 0;
  if (Notification.permission !== 'granted') return 0;

  const todayStr = format(now, 'yyyy-MM-dd');
  const sentKey = `loom_notified_${todayStr}`;
  const legacySentKey = `lifeatlas_notified_${todayStr}`;
  let sent;
  try {
    sent = JSON.parse(localStorage.getItem(sentKey) || localStorage.getItem(legacySentKey) || '[]');
    if (!Array.isArray(sent)) sent = [];
  } catch {
    sent = [];
  }
  const sentSet = new Set(sent);

  const { reminders } = getPendingReminders(userData, t, now);
  let dispatched = 0;

  for (const r of reminders) {
    if (r.type !== 'mood') continue;
    if (sentSet.has(r.id)) continue;
    try {
      new Notification(`Loom — ${r.title}`, {
        body: r.desc,
        icon: '/icons/icon-192.png',
        tag: r.id,
      });
      sentSet.add(r.id);
      dispatched += 1;
    } catch {
      // Ignore notification errors in restricted contexts
    }
  }

  if (dispatched > 0) {
    try {
      localStorage.setItem(sentKey, JSON.stringify(Array.from(sentSet)));
    } catch {
      // Ignore storage quota errors
    }
  }

  return dispatched;
}

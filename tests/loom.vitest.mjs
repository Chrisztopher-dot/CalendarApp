import { describe, it, expect } from 'vitest';
import {
  getEventDurationHours,
  resolveEnergyCapacity,
  calculateDailyEnergyBudget,
  calculateWeeklyEnergyBudget,
} from '../src/services/energyBudget.js';
import {
  isPomodoroEvent,
  findBestPomodoroWindow,
  computeTagEveningCorrelations,
  computeEnergyMoodCorrelation,
  computeHabitMoodBoost,
  generateOnDeviceInsights,
} from '../src/services/analyticsEngine.js';
import {
  buildRitualSnapshot,
  buildWeeklyReviewSummary,
} from '../src/services/ritualUtils.js';
import {
  isValidAiEndpoint,
  buildAssistantContext,
  sanitizeAssistantActions,
  createLocalMockAdapter,
  createAssistantAdapter,
} from '../src/services/aiAssistant.js';

describe('Energy Budget calculator', () => {
  it('computes event duration and clamps capacity cleanly', () => {
    expect(getEventDurationHours({ startTime: '09:00', endTime: '10:30' })).toBe(1.5);
    expect(getEventDurationHours({ startTime: '11:00', endTime: '11:10' })).toBe(0.25);
    expect(getEventDurationHours({})).toBe(1);
    expect(resolveEnergyCapacity({ energyCapacity: 0 })).toBe(1);
    expect(resolveEnergyCapacity({ energyCapacity: 20 })).toBe(12);
    expect(resolveEnergyCapacity({})).toBe(4);
  });

  it('flags days exceeding configured draining capacity as overloaded', () => {
    const events = [
      { id: '1', startTime: '09:00', endTime: '11:00', energy: 'draining' },
      { id: '2', startTime: '13:00', endTime: '15:30', energy: 'draining' },
      { id: '3', startTime: '16:00', endTime: '17:00', energy: 'energizing' },
    ];
    const budget = calculateDailyEnergyBudget(events, 4, '2026-12-29');
    expect(budget.drainingHours).toBe(4.5);
    expect(budget.energizingHours).toBe(1);
    expect(budget.isOverloaded).toBe(true);
    expect(budget.status).toBe('overloaded');
    expect(budget.netBalance).toBe(-3.5);
  });

  it('aggregates weekly budget and expands recurring events', () => {
    const events = [
      { id: 'rec', date: '2026-12-28', startTime: '09:00', endTime: '11:00', energy: 'draining', recurrence: 'daily' },
    ];
    const weekly = calculateWeeklyEnergyBudget(events, new Date(2026, 11, 29), 4);
    expect(weekly.days).toHaveLength(7);
    expect(weekly.drainingHours).toBe(14);
    expect(weekly.overloadedDays).toHaveLength(0);
    expect(weekly.isOverloaded).toBe(false);
  });
});

describe('On-Device Correlation Engine', () => {
  it('detects Pomodoro events and finds the best 2.5h completion window', () => {
    expect(isPomodoroEvent({ title: '⏱️ Refactor (25m)' })).toBe(true);
    expect(isPomodoroEvent({ title: 'Team lunch' })).toBe(false);

    const events = [
      { startTime: '09:00', title: '⏱️ A (25m)' },
      { startTime: '09:45', title: '⏱️ B (25m)' },
      { startTime: '10:30', title: '⏱️ C (25m)' },
      { startTime: '16:00', title: '⏱️ D (25m)' },
    ];
    const best = findBestPomodoroWindow(events, 2);
    expect(best).not.toBeNull();
    expect(best.count).toBe(3);
    expect(best.startTime).toBe('09:00');
    expect(best.endTime).toBe('11:30');
    expect(best.sharePct).toBe(75);
  });

  it('computes evening mood lift for Outdoors days', () => {
    const moods = [
      { date: '2026-12-01', slot: 'morning', score: 3, activities: ['outdoors'] },
      { date: '2026-12-01', slot: 'evening', score: 5, activities: ['rest'] },
      { date: '2026-12-02', slot: 'morning', score: 3, activities: ['outdoors'] },
      { date: '2026-12-02', slot: 'evening', score: 4, activities: ['rest'] },
      { date: '2026-12-03', slot: 'evening', score: 3, activities: ['work'] },
      { date: '2026-12-04', slot: 'evening', score: 3, activities: ['work'] },
    ];
    const corrs = computeTagEveningCorrelations(moods, 2);
    const outdoors = corrs.find((c) => c.tagId === 'outdoors');
    expect(outdoors).toBeDefined();
    expect(outdoors.delta).toBe(1.5);
  });

  it('computes energy overload and habit mood correlations and formats bilingual insights', () => {
    const events = [
      { date: '2026-12-01', startTime: '09:00', endTime: '14:00', energy: 'draining' },
      { date: '2026-12-02', startTime: '09:00', endTime: '10:00', energy: 'energizing' },
      { date: '2026-12-03', startTime: '09:00', endTime: '10:00', energy: 'neutral' },
      { date: '2026-12-04', startTime: '09:00', endTime: '09:25', title: '⏱️ Focus (25m)' },
      { date: '2026-12-05', startTime: '09:30', endTime: '09:55', title: '⏱️ Focus (25m)' },
    ];
    const moods = [
      { date: '2026-12-01', slot: 'evening', score: 2, activities: ['work'] },
      { date: '2026-12-02', slot: 'evening', score: 5, activities: ['outdoors'] },
      { date: '2026-12-03', slot: 'evening', score: 4, activities: ['outdoors'] },
      { date: '2026-12-04', slot: 'evening', score: 4, activities: ['reading'] },
      { date: '2026-12-05', slot: 'evening', score: 2, activities: ['work'] },
    ];
    const habits = [
      { id: 'h1', title: 'Walk', completedDates: ['2026-12-02', '2026-12-03', '2026-12-04'] },
    ];

    const energyCorr = computeEnergyMoodCorrelation(events, moods, 4);
    expect(energyCorr).not.toBeNull();
    expect(energyCorr.delta).toBeLessThan(0);

    const habitBoost = computeHabitMoodBoost(habits, moods);
    expect(habitBoost).not.toBeNull();
    expect(habitBoost.delta).toBeGreaterThan(0);

    const insights = generateOnDeviceInsights({ events, moods, habits, settings: { energyCapacity: 4 } });
    expect(insights.length).toBeGreaterThanOrEqual(3);
    expect(insights.some((i) => i.kind === 'pomodoro_window')).toBe(true);
    expect(insights.some((i) => i.kind === 'energy_overload')).toBe(true);
  });
});

describe('Ritual Mode & Weekly Review helpers', () => {
  it('builds morning/evening ritual snapshots and filters rollover candidates safely', () => {
    const now = new Date(2026, 11, 29, 9, 0, 0);
    const snapshot = buildRitualSnapshot(
      {
        events: [
          { id: 'e1', date: '2026-12-29', startTime: '09:00', endTime: '10:00', title: 'Meeting', energy: 'draining' },
          { id: 'e2', date: '2026-12-29', startTime: '10:00', endTime: '10:25', title: '⏱️ Focus (25m)' },
          { id: 'e3', date: '2026-12-22', startTime: '08:00', endTime: '09:00', title: 'Standup', recurrence: 'weekly' },
        ],
        habits: [
          { id: 'h1', title: 'Walk', completedDates: ['2026-12-29'] },
          { id: 'h2', title: 'Read', completedDates: [] },
        ],
        moods: [],
        settings: { dailyFocus: { '2026-12-29': 'Ship Loom' } },
      },
      now
    );

    expect(snapshot.tomorrowStr).toBe('2026-12-30');
    expect(snapshot.focusIntention).toBe('Ship Loom');
    expect(snapshot.pendingHabits).toHaveLength(1);
    expect(snapshot.rolloverCandidates.map((e) => e.id)).toEqual(['e1']);
  });

  it('generates formatted Markdown weekly review summary', () => {
    const now = new Date(2026, 11, 29, 12, 0, 0);
    const summary = buildWeeklyReviewSummary(
      {
        moods: [{ date: '2026-12-29', slot: 'morning', score: 4, activities: ['outdoors'] }],
        events: [{ date: '2026-12-29', startTime: '09:00', endTime: '09:25', title: '⏱️ Sprint (25m)', energy: 'neutral' }],
        habits: [{ id: 'h1', title: 'Walk', completedDates: ['2026-12-29'] }],
        goals: [{ id: 'g1', title: 'Ship', progress: 80, completed: false }],
      },
      now,
      'en'
    );
    expect(summary.avgMood).toBe(4);
    expect(summary.pomodoroCount).toBe(1);
    const md = summary.formatMarkdown({ winText: 'Shipped Loom v2' });
    expect(md).toContain('## Weekly Review');
    expect(md).toContain('Shipped Loom v2');
    expect(md).toContain('Completed Pomodoros');
  });
});

describe('AI Assistant Local Fallback Adapter & Security', () => {
  it('validates BYOK endpoints strictly', () => {
    expect(isValidAiEndpoint('https://api.openai.com/v1/chat/completions')).toBe(true);
    expect(isValidAiEndpoint('http://localhost:11434/v1/chat/completions')).toBe(true);
    expect(isValidAiEndpoint('http://evil.example.com/api')).toBe(false);
    expect(isValidAiEndpoint('javascript:alert(1)')).toBe(false);
  });

  it('respects opt-in context scopes strictly', () => {
    const userData = {
      events: [{ id: 'e1', date: '2026-12-29', title: 'Secret Meeting', startTime: '10:00', endTime: '11:00', energy: 'draining' }],
      moods: [{ date: '2026-12-29', slot: 'morning', score: 4, activities: ['outdoors'] }],
      goals: [{ id: 'g1', title: 'Launch Product', progress: 50, completed: false }],
    };
    const scoped = buildAssistantContext(
      userData,
      { includeCalendar: true, includeMood: false, includeGoals: false },
      new Date(2026, 11, 29, 9, 0)
    );
    expect(scoped.includedScopes).toEqual(['calendar']);
    expect(scoped.calendar).toBeDefined();
    expect(scoped.mood).toBeUndefined();
    expect(scoped.goals).toBeUndefined();
  });

  it('sanitizes assistant action cards against strict allowlist', () => {
    const sanitized = sanitizeAssistantActions([
      { type: 'create_event', label: 'Add Event', payload: { title: 'Walk', energy: 'energizing' } },
      { type: 'delete_all_data', label: 'Malicious', payload: {} },
    ]);
    expect(sanitized).toHaveLength(1);
    expect(sanitized[0].type).toBe('create_event');
  });

  it('runs deterministic local mock fallback with zero external calls', async () => {
    const adapter = createAssistantAdapter({ provider: 'local', apiKey: '' });
    expect(adapter.id).toBe('local');
    expect(adapter.isMock).toBe(true);

    const context = buildAssistantContext(
      {
        events: [
          { id: 'e1', date: '2026-12-29', title: 'Deep Work', startTime: '09:00', endTime: '14:00', energy: 'draining' },
        ],
        moods: [{ date: '2026-12-29', slot: 'evening', score: 4, activities: ['outdoors'] }],
        goals: [{ id: 'g1', title: 'Ship Loom', progress: 75, completed: false, section: 'Work' }],
        settings: { energyCapacity: 4 },
      },
      { includeCalendar: true, includeMood: true, includeGoals: true },
      new Date(2026, 11, 29, 10, 0)
    );

    const energyReply = await createLocalMockAdapter().respond('Check my energy overload', context, 'en');
    expect(energyReply.mode).toBe('local');
    expect(energyReply.text).toMatch(/5h/);
    expect(energyReply.actions.some((a) => a.type === 'create_event')).toBe(true);

    const focusReply = await adapter.respond('Suggest focus goal', context, 'en');
    expect(focusReply.text).toContain('Ship Loom');
    expect(focusReply.actions.some((a) => a.type === 'start_pomodoro')).toBe(true);
  });
});

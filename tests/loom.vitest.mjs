import { describe, it, expect } from 'vitest';
import {
  getEventDurationHours,
  resolveEnergyCapacity,
  calculateDailyEnergyBudget,
  calculateWeeklyEnergyBudget,
} from '../src/services/energyBudget.ts';
import {
  isPomodoroEvent,
  findBestPomodoroWindow,
  computeTagEveningCorrelations,
  computeEnergyMoodCorrelation,
  computeHabitMoodBoost,
  generateOnDeviceInsights,
} from '../src/services/analyticsEngine.ts';
import {
  buildRitualSnapshot,
  buildWeeklyReviewSummary,
} from '../src/services/ritualUtils.ts';
import {
  DEFAULT_CONTEXT_SCOPES,
  buildAssistantContext,
  estimateContextTokens,
} from '../src/services/contextBuilder.ts';
import {
  isValidAiEndpoint,
  validateProposedActions,
  sanitizeAssistantActions,
  parseAssistantResponse,
  createLocalMockAdapter,
  createAssistantAdapter,
} from '../src/services/aiAssistant.ts';
import { parseQuickCapture } from '../src/services/quickCaptureParser.ts';
import { createChordHandler, NAVIGATION_SHORTCUTS } from '../src/services/shortcuts.ts';
import { sanitizeMarkdownUrl } from '../src/components/common/MarkdownContent.jsx';
import { parseICS } from '../src/services/icsUtils.js';
import {
  isBlockedHost,
  validateTargetUrl,
  isAllowedContentType,
  checkProxyRateLimit,
  resetProxyRateLimit,
} from '../server/icsProxy.mjs';
import {
  BACKUP_SCHEMA_VERSION,
  encryptBackupObject,
  decryptBackupObject,
} from '../src/services/cryptoBackup.js';
import {
  estimateIcsEventCount,
  computeInsightsAsync,
  parseICSAsync,
  encryptBackupAsync,
  decryptBackupAsync,
} from '../src/services/computeWorkerClient.ts';
import { searchLocalWorkspace } from '../src/services/localSearch.ts';
import { getLocalTodayStr } from '../src/utils/formatters.js';
import { isQuotaExceededError } from '../src/services/idbStorage.js';
import { importUserData } from '../src/services/storage.js';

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

describe('AI Assistant Context Builder, Local Fallback Adapter & Security', () => {
  it('validates BYOK endpoints strictly', () => {
    expect(isValidAiEndpoint('https://api.openai.com/v1/chat/completions')).toBe(true);
    expect(isValidAiEndpoint('http://localhost:11434/v1/chat/completions')).toBe(true);
    expect(isValidAiEndpoint('http://evil.example.com/api')).toBe(false);
    expect(isValidAiEndpoint('javascript:alert(1)')).toBe(false);
  });

  it('uses safe default scopes and strictly excludes unchecked domains, media, and sealed capsules', () => {
    expect(DEFAULT_CONTEXT_SCOPES).toEqual({
      includeCalendar: true,
      includeEnergyAndHabits: true,
      includeMood: false,
      includeGoals: false,
      includeJournal: false,
    });

    const userData = {
      events: [{ id: 'e1', date: '2026-12-29', title: 'Secret Meeting', startTime: '10:00', endTime: '11:00', energy: 'draining' }],
      habits: [{ id: 'h1', title: 'Walk', completedDates: ['2026-12-29'] }],
      moods: [{ date: '2026-12-29', slot: 'morning', score: 4, activities: ['outdoors'] }],
      goals: [{ id: 'g1', title: 'Launch Product', progress: 50, completed: false }],
      notes: [
        { id: 'n1', date: '2026-12-28', title: 'Public Reflection', section: 'Work', content: 'A'.repeat(400) },
        { id: 'n2', date: '2026-12-20', title: 'Sealed Letter', section: 'Activities', unlockDate: '2027-06-01', content: 'TOP SECRET FUTURE' },
      ],
      media: [{ id: 'm1', title: 'Photo', dataUrl: 'data:image/png;base64,HUGE_BLOB' }],
      settings: { energyCapacity: 4 },
    };

    const now = new Date(2026, 11, 29, 9, 0);
    const defaultCtx = buildAssistantContext(userData, undefined, now);
    expect(defaultCtx.includedScopes).toEqual(['calendar', 'energyAndHabits']);
    expect(defaultCtx.calendar).toBeDefined();
    expect(defaultCtx.energyAndHabits).toBeDefined();
    expect(defaultCtx.mood).toBeUndefined();
    expect(defaultCtx.goals).toBeUndefined();
    expect(defaultCtx.journal).toBeUndefined();
    expect(JSON.stringify(defaultCtx)).not.toContain('HUGE_BLOB');

    const journalOnly = buildAssistantContext(
      userData,
      {
        includeCalendar: false,
        includeEnergyAndHabits: false,
        includeMood: false,
        includeGoals: false,
        includeJournal: true,
      },
      now
    );
    expect(journalOnly.includedScopes).toEqual(['journal']);
    expect(journalOnly.journal?.recentCount).toBe(1);
    expect(journalOnly.journal?.excerpts[0].excerpt.length).toBeLessThanOrEqual(160);
    expect(JSON.stringify(journalOnly)).not.toContain('TOP SECRET FUTURE');
    expect(estimateContextTokens(journalOnly)).toBeGreaterThan(0);
  });

  it('rejects malformed, unsafe, and unknown-ID proposed actions', () => {
    const knownEventIds = new Set(['evt-valid']);
    const malicious = JSON.parse('{"type":"create_event","label":"Bad","payload":{"title":"X","date":"2026-12-29","__proto__":{"polluted":true}}}');
    const validated = validateProposedActions(
      [
        { type: 'delete_all_data', label: 'Malicious', payload: {} },
        { type: 'create_event', label: 'Bad date', payload: { title: 'Test', date: '2026-02-30', startTime: '09:00', endTime: '10:00' } },
        { type: 'create_event', label: 'Reversed time', payload: { title: 'Test', date: '2026-12-29', startTime: '12:00', endTime: '10:00' } },
        { type: 'create_event', label: 'Empty title', payload: { title: '   ', date: '2026-12-29' } },
        { type: 'log_mood', label: 'Out of range', payload: { date: '2026-12-29', slot: 'morning', score: 6 } },
        { type: 'log_mood', label: 'Float score', payload: { date: '2026-12-29', slot: 'morning', score: 3.5 } },
        { type: 'reschedule_event', label: 'Unknown ID', payload: { eventId: 'evt-ghost', fromDate: '2026-12-29', toDate: '2026-12-30' } },
        { type: 'reschedule_event', label: 'Same day', payload: { eventId: 'evt-valid', fromDate: '2026-12-29', toDate: '2026-12-29' } },
        { type: 'create_journal_note', label: 'Empty note', payload: { title: 'T', date: '2026-12-29', content: '   ' } },
        malicious,
        { type: 'create_event', label: 'Valid Event', payload: { title: 'Walk', date: '2026-12-29', startTime: '15:00', endTime: '15:30', energy: 'energizing', section: 'Health' } },
        { type: 'save_journal', label: 'Legacy alias', payload: { title: 'Note', date: '2026-12-29', section: 'Work', content: 'Saved!' } },
        { type: 'log_mood', label: 'Valid Mood', payload: { date: '2026-12-29', slot: 'afternoon', score: 4, activities: ['outdoors', 'evil_tag'] } },
        { type: 'start_pomodoro', label: 'Clamped', payload: { title: 'Sprint', section: 'Work', durationMinutes: 999 } },
        { type: 'reschedule_event', label: 'Valid Move', payload: { eventId: 'evt-valid', eventTitle: 'Heavy Block', fromDate: '2026-12-29', toDate: '2026-12-31', reason: 'Balance load' } },
      ],
      { todayStr: '2026-12-29', knownEventIds }
    );

    expect(validated).toHaveLength(5);
    expect(validated.map((a) => a.type)).toEqual([
      'create_event',
      'create_journal_note',
      'log_mood',
      'start_pomodoro',
      'reschedule_event',
    ]);
    expect(validated[2].payload.activities).toEqual(['outdoors']);
    expect(validated[3].payload.durationMinutes).toBe(90);
    expect(sanitizeAssistantActions([{ type: 'delete_all', payload: {} }])).toEqual([]);
  });

  it('parses structured JSON, fenced JSON, and plain text fallback from BYOK models', () => {
    const context = { date: '2026-12-29', calendar: { todayEvents: [{ id: 'e1', isRecurring: false }], upcomingEvents: [] } };
    const fenced = parseAssistantResponse(
      '```json\n{"text":"Plan updated.","proposedActions":[{"type":"create_event","label":"Walk","payload":{"title":"Walk","date":"2026-12-29","startTime":"12:00","endTime":"12:30","energy":"energizing","section":"Health"}}]}\n```',
      context,
      'en'
    );
    expect(fenced.text).toBe('Plan updated.');
    expect(fenced.proposedActions).toHaveLength(1);
    expect(fenced.proposedActions[0].type).toBe('create_event');

    const plain = parseAssistantResponse('Take a short break.', context, 'en');
    expect(plain.text).toBe('Take a short break.');
    expect(plain.proposedActions.some((a) => a.type === 'create_journal_note')).toBe(true);
  });

  it('runs deterministic local mock fallback with intent detection and proposedActions[]', async () => {
    const adapter = createAssistantAdapter({ provider: 'local', apiKey: '' });
    expect(adapter.id).toBe('local');
    expect(adapter.isMock).toBe(true);

    const context = buildAssistantContext(
      {
        events: [
          { id: 'e1', date: '2026-12-29', title: 'Deep Work', startTime: '09:00', endTime: '14:00', energy: 'draining' },
        ],
        habits: [{ id: 'h1', title: 'Walk', completedDates: [] }],
        moods: [{ date: '2026-12-29', slot: 'morning', score: 4, activities: ['outdoors'] }],
        goals: [{ id: 'g1', title: 'Ship Loom', progress: 75, completed: false, section: 'Work' }],
        notes: [{ id: 'n1', date: '2026-12-28', title: 'Log', section: 'Work', content: 'Momentum is strong.' }],
        settings: { energyCapacity: 4 },
      },
      {
        includeCalendar: true,
        includeEnergyAndHabits: true,
        includeMood: true,
        includeGoals: true,
        includeJournal: true,
      },
      new Date(2026, 11, 29, 10, 0)
    );

    expect(context.energyAndHabits?.weeklyBudget.overloadedDays).toContain('2026-12-29');

    const energyReply = await createLocalMockAdapter().respond('Am I overloaded this week?', context, 'en');
    expect(energyReply.mode).toBe('local');
    expect(energyReply.text).toMatch(/5h/);
    expect(energyReply.text).not.toContain('****');
    expect(energyReply.proposedActions.some((a) => a.type === 'reschedule_event')).toBe(true);
    expect(energyReply.proposedActions.some((a) => a.type === 'create_event')).toBe(true);

    const weekReply = await adapter.respond('Summarize my week', context, 'en');
    expect(weekReply.proposedActions.some((a) => a.type === 'create_journal_note')).toBe(true);

    const moodReply = await adapter.respond('What boosts my mood?', context, 'en');
    expect(moodReply.proposedActions.some((a) => a.type === 'log_mood')).toBe(true);

    const focusReply = await adapter.respond('Find time for my active goal', context, 'en');
    expect(focusReply.text).toContain('Ship Loom');
    expect(focusReply.proposedActions.some((a) => a.type === 'start_pomodoro')).toBe(true);
  });
});

describe('Quick Capture local parser', () => {
  const now = new Date(2026, 11, 29, 10, 0); // Tuesday

  it('detects Swedish/English relative dates, times, and #LifeArea tags for events', () => {
    const parsedSv = parseQuickCapture('Löprunda imorgon 18:00 #hälsa', now);
    expect(parsedSv.kind).toBe('event');
    expect(parsedSv.date).toBe('2026-12-30');
    expect(parsedSv.startTime).toBe('18:00');
    expect(parsedSv.endTime).toBe('18:45');
    expect(parsedSv.section).toBe('Health');
    expect(parsedSv.title).toBe('Löprunda');

    const parsedRange = parseQuickCapture('Design review today 14:00-15:30 #work', now);
    expect(parsedRange.kind).toBe('event');
    expect(parsedRange.date).toBe('2026-12-29');
    expect(parsedRange.startTime).toBe('14:00');
    expect(parsedRange.endTime).toBe('15:30');
    expect(parsedRange.section).toBe('Work');
  });

  it('detects quick mood check-ins and defaults plain dumps to notes', () => {
    const mood = parseQuickCapture('humör 5/5 bra morgonpromenad #health', now);
    expect(mood.kind).toBe('mood');
    expect(mood.moodScore).toBe(5);
    expect(mood.section).toBe('Health');

    const note = parseQuickCapture('Idea for portfolio architecture #production', now);
    expect(note.kind).toBe('note');
    expect(note.section).toBe('Production');
    expect(note.title).toBe('Idea for portfolio architecture');
  });
});

describe('G + <key> chord shortcut handler', () => {
  it('dispatches navigation and assistant chords cleanly while ignoring inputs', () => {
    const calls = [];
    const timers = [];
    const chord = createChordHandler({
      onNavigate: (target) => calls.push(`nav:${target}`),
      onOpenAssistant: () => calls.push('assistant'),
      onQuickMood: () => calls.push('mood'),
      setTimer: (fn) => {
        timers.push(fn);
        return timers.length - 1;
      },
      clearTimer: () => {},
    });

    expect(NAVIGATION_SHORTCUTS).toEqual({
      t: 'today',
      c: 'calendar',
      j: 'journal',
      i: 'insights',
      g: 'goals',
    });

    // Ignored inside form fields
    chord.handleKeyDown({ key: 'g', target: { tagName: 'INPUT' } });
    expect(chord.isPending()).toBe(false);

    // G -> C navigates to calendar
    chord.handleKeyDown({ key: 'g', target: { tagName: 'BODY' } });
    expect(chord.isPending()).toBe(true);
    chord.handleKeyDown({ key: 'c', target: { tagName: 'BODY' }, preventDefault: () => {} });
    expect(calls).toContain('nav:calendar');

    // G -> A opens Loom Assistant
    chord.handleKeyDown({ key: 'g', target: { tagName: 'BODY' } });
    chord.handleKeyDown({ key: 'a', target: { tagName: 'BODY' }, preventDefault: () => {} });
    expect(calls).toContain('assistant');

    // Timeout clears armed chord
    chord.handleKeyDown({ key: 'g', target: { tagName: 'BODY' } });
    expect(chord.isPending()).toBe(true);
    timers[timers.length - 1]();
    expect(chord.isPending()).toBe(false);

    // Standalone M opens mood check-in
    chord.handleKeyDown({ key: 'm', target: { tagName: 'BODY' }, preventDefault: () => {} });
    expect(calls).toContain('mood');
  });
});

describe('Security Hardening Suite', () => {
  it('sanitizes Markdown link URLs and .ics imports against XSS and control chars', () => {
    expect(sanitizeMarkdownUrl('https://example.com/docs')).toBe('https://example.com/docs');
    expect(sanitizeMarkdownUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeMarkdownUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeMarkdownUrl('https://user:pass@example.com/')).toBeNull();
    expect(sanitizeMarkdownUrl('https://example.com/\u0000evil')).toBe('https://example.com/evil');

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'SUMMARY:Meeting\u0000\u0007 Test',
      'DESCRIPTION:Safe\\nNote\u000bHere',
      'URL:javascript:alert(1)',
      'DTSTART:20261230T100000',
      'DTEND:20261230T110000',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'SUMMARY:Valid URL Event',
      'URL:https://example.com/event',
      'DTSTART:20261231T120000',
      'DTEND:20261231T130000',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const parsed = parseICS(ics);
    expect(parsed).toHaveLength(2);
    expect(parsed[0].title).toBe('Meeting Test');
    expect(parsed[0].description).toBe('Safe\nNoteHere');
    expect(parsed[0].url).toBeUndefined();
    expect(parsed[1].url).toBe('https://example.com/event');
  });

  it('enforces SSRF IP/URL blocks, Content-Type allowlist, and rate limiting in icsProxy', () => {
    expect(isBlockedHost('127.0.0.1')).toBe(true);
    expect(isBlockedHost('localhost')).toBe(true);
    expect(isBlockedHost('10.1.2.3')).toBe(true);
    expect(isBlockedHost('172.16.0.5')).toBe(true);
    expect(isBlockedHost('192.168.0.10')).toBe(true);
    expect(isBlockedHost('169.254.169.254')).toBe(true);
    expect(isBlockedHost('::1')).toBe(true);
    expect(isBlockedHost('fc00::1')).toBe(true);
    expect(isBlockedHost('::ffff:127.0.0.1')).toBe(true);
    expect(validateTargetUrl('ftp://example.com/cal.ics')).toBeNull();
    expect(validateTargetUrl('file:///etc/passwd')).toBeNull();
    expect(validateTargetUrl('https://calendar.google.com/cal.ics')).not.toBeNull();

    expect(isAllowedContentType('text/calendar; charset=utf-8')).toBe(true);
    expect(isAllowedContentType('text/plain')).toBe(true);
    expect(isAllowedContentType('text/html; charset=utf-8')).toBe(false);
    expect(isAllowedContentType('application/javascript')).toBe(false);

    resetProxyRateLimit();
    for (let i = 0; i < 3; i += 1) {
      expect(checkProxyRateLimit('test-ip', { now: 1000, maxRequests: 3, windowMs: 10_000 })).toBe(true);
    }
    expect(checkProxyRateLimit('test-ip', { now: 2000, maxRequests: 3, windowMs: 10_000 })).toBe(false);
    expect(checkProxyRateLimit('test-ip', { now: 12_000, maxRequests: 3, windowMs: 10_000 })).toBe(true);
    resetProxyRateLimit();
  });

  it('encrypts backups with fresh salt/IV, schemaVersion, >=100k PBKDF2, and non-leaking errors', async () => {
    const sample = { events: [{ id: 'e1', title: 'Private' }], notes: [] };
    const encA = await encryptBackupObject(sample, 'strong-passphrase');
    const encB = await encryptBackupObject(sample, 'strong-passphrase');

    expect(encA.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
    expect(encA.iterations).toBeGreaterThanOrEqual(100000);
    expect(encA.salt).not.toBe(encB.salt);
    expect(encA.iv).not.toBe(encB.iv);

    const dec = await decryptBackupObject(encA, 'strong-passphrase');
    expect(dec).toEqual(sample);

    await expect(decryptBackupObject(encA, 'wrong-passphrase')).rejects.toThrow(/incorrect passphrase or corrupted data/i);
    await expect(
      decryptBackupObject({ ...encA, iterations: 5000 }, 'strong-passphrase')
    ).rejects.toThrow(/invalid key derivation/i);
  });
});

describe('Compute Worker client fallback & Local full-text search', () => {
  it('estimates .ics event counts and falls back gracefully when Worker is unavailable', async () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'SUMMARY:Planning Session',
      'DTSTART:20261230T090000',
      'DTEND:20261230T100000',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    expect(estimateIcsEventCount(ics)).toBe(1);
    const parsed = await parseICSAsync(ics);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].title).toBe('Planning Session');

    const insights = await computeInsightsAsync({ events: [], moods: [], habits: [] });
    expect(Array.isArray(insights)).toBe(true);

    const payload = await encryptBackupAsync({ notes: [{ id: 'n1', title: 'Hi' }] }, 'strong-passphrase');
    const decrypted = await decryptBackupAsync(payload, 'strong-passphrase');
    expect(decrypted).toEqual({ notes: [{ id: 'n1', title: 'Hi' }] });
  });

  it('searches notes, mood notes, and #LifeArea tags while excluding archived & sealed capsules', () => {
    const sample = {
      notes: [
        { id: 'n1', title: 'Trail run log', content: 'Felt energized in the forest.', date: '2026-12-20', section: 'Health' },
        { id: 'n2', title: 'Archived secret', content: 'forest', date: '2026-12-10', section: 'Health', archived: true },
        { id: 'n3', title: 'Future capsule', content: 'forest', date: '2026-12-10', section: 'Health', isCapsule: true, unlockDate: '2099-01-01' },
      ],
      moods: [
        { id: 'm1', date: '2026-12-21', slot: 'evening', score: 5, activities: ['outdoors'], note: 'Calm evening walk in the forest' },
      ],
      events: [
        { id: 'e1', title: 'Architecture Review', date: '2026-12-22', section: 'Work', description: 'Check CSP headers' },
      ],
      goals: [
        { id: 'g1', title: 'Run 10k', section: 'Health', progress: 60, notes: 'Consistency beats intensity' },
      ],
    };

    const hits = searchLocalWorkspace(sample, 'forest');
    expect(hits.map((h) => h.id)).toContain('note-n1');
    expect(hits.map((h) => h.id)).toContain('mood-m1');
    expect(hits.map((h) => h.id)).not.toContain('note-n2');
    expect(hits.map((h) => h.id)).not.toContain('note-n3');

    const healthHits = searchLocalWorkspace(sample, '#hälsa');
    expect(healthHits.every((h) => h.section === 'Health')).toBe(true);
    expect(healthHits.some((h) => h.id === 'goal-g1')).toBe(true);
  });
});

describe('Edge cases: Energy Budget, Quick Capture & Local Search', () => {
  it('energyBudget handles midnight crossings, invalid times, and clamping bounds', () => {
    expect(getEventDurationHours({ startTime: '23:30', endTime: '00:30' })).toBe(1);
    expect(getEventDurationHours({ startTime: '23:00', endTime: '23:59' })).toBe(0.98);
    expect(getEventDurationHours({ startTime: '10:00', endTime: '10:05' })).toBe(0.25);
    expect(getEventDurationHours({ startTime: '06:00', endTime: '22:00' })).toBe(12);
    expect(getEventDurationHours({ startTime: '25:00', endTime: '26:00' })).toBe(1);
    expect(getEventDurationHours(null)).toBe(1);

    expect(resolveEnergyCapacity({ energyCapacity: NaN })).toBe(4);
    expect(resolveEnergyCapacity({ energyCapacity: 0 })).toBe(1);
    expect(resolveEnergyCapacity({ energyCapacity: 99 })).toBe(12);

    const zeroCap = calculateDailyEnergyBudget(
      [{ startTime: '09:00', endTime: '11:00', energy: 'draining' }],
      0,
      '2028-02-29'
    );
    expect(zeroCap.capacity).toBe(4);
    expect(zeroCap.isOverloaded).toBe(false);

    const negCap = calculateDailyEnergyBudget(
      [{ startTime: '09:00', endTime: '11:00', energy: 'draining' }],
      -2,
      '2028-02-29'
    );
    expect(negCap.capacity).toBe(1);
    expect(negCap.isOverloaded).toBe(true);
  });

  it('energyBudget aggregates leap-year weeks spanning 2028-02-29 cleanly', () => {
    const leapDate = new Date('2028-02-29T12:00:00');
    const events = [
      { id: 'leap-1', title: 'Leap Sprint', date: '2028-02-29', startTime: '09:00', endTime: '12:00', energy: 'draining' },
      { id: 'leap-2', title: 'Winter Walk', date: '2028-03-01', startTime: '12:00', endTime: '13:00', energy: 'energizing' },
    ];
    const weekly = calculateWeeklyEnergyBudget(events, leapDate, 4);
    expect(weekly.days.some((d) => d.date === '2028-02-29')).toBe(true);
    expect(weekly.days.some((d) => d.date === '2028-03-01')).toBe(true);
    expect(weekly.drainingHours).toBe(3);
    expect(weekly.energizingHours).toBe(1);
    expect(weekly.isOverloaded).toBe(false);
  });

  it('quickCaptureParser validates leap-year dates and clamps late-night times at 23:59', () => {
    const base = new Date(2028, 1, 28, 18, 0, 0);
    const validLeap = parseQuickCapture('Tandläkare 2028-02-29 14:00 #hälsa', base);
    expect(validLeap.kind).toBe('event');
    expect(validLeap.date).toBe('2028-02-29');
    expect(validLeap.section).toBe('Health');

    const invalidLeap = parseQuickCapture('Möte 2027-02-29 utan tid', base);
    expect(invalidLeap.detectedDate).toBe(false);
    expect(invalidLeap.kind).toBe('note');
    expect(invalidLeap.date).toBe('2028-02-28');

    const midnightClamp = parseQuickCapture('Sen deploy 23:45', base);
    expect(midnightClamp.kind).toBe('event');
    expect(midnightClamp.startTime).toBe('23:45');
    expect(midnightClamp.endTime).toBe('23:59');

    const invertedRange = parseQuickCapture('Skift 23:30-00:30', base);
    expect(invertedRange.detectedTime).toBe(false);
  });

  it('quickCaptureParser preserves unknown #tags, Swedish/German characters, and empty input', () => {
    const base = new Date(2027, 0, 1, 10, 0, 0); // Friday
    const empty = parseQuickCapture('   ', base);
    expect(empty.kind).toBe('note');
    expect(empty.title).toBe('');
    expect(empty.date).toBe('2027-01-01');

    const unknownTag = parseQuickCapture('Köp mjölk #okändtagg #123test', base);
    expect(unknownTag.detectedTag).toBeNull();
    expect(unknownTag.section).toBe('Work');
    expect(unknownTag.title).toContain('#okändtagg');
    expect(unknownTag.title).toContain('#123test');

    const specialChars = parseQuickCapture('Überprüfung Straße måndag 09:00 #träning', base);
    expect(specialChars.kind).toBe('event');
    expect(specialChars.section).toBe('Health');
    expect(specialChars.date).toBe('2027-01-04');
    expect(specialChars.title).toContain('Überprüfung');
    expect(specialChars.title).toContain('Straße');
  });

  it('searchLocalWorkspace handles empty queries, bare hashes, and unknown #tags safely', () => {
    const data = {
      notes: [{ id: 'n1', title: 'Översikt', content: 'Planering för året', date: '2027-01-01', section: 'Work' }],
      moods: [],
      events: [],
      goals: [],
    };
    expect(searchLocalWorkspace(data, '')).toEqual([]);
    expect(searchLocalWorkspace(data, '   ')).toEqual([]);
    expect(searchLocalWorkspace(data, '#')).toEqual([]);
    expect(searchLocalWorkspace(null, 'översikt')).toEqual([]);
    expect(searchLocalWorkspace(data, '#finnsinte')).toEqual([]);
  });

  it('searchLocalWorkspace matches Swedish/German special chars and leap-year dates', () => {
    const data = {
      notes: [
        { id: 'n-de', title: 'München Straße', content: 'Große Pläne für Frühling', date: '2028-02-29', section: 'Hobbies' },
      ],
      events: [
        { id: 'e-sv', title: 'Årsmöte på Södermalm', description: 'Förbered frågor', date: '2028-02-29', section: 'Work' },
      ],
      moods: [],
      goals: [],
    };

    const deHits = searchLocalWorkspace(data, 'münchen straße');
    expect(deHits.map((h) => h.id)).toEqual(['note-n-de']);

    const svHits = searchLocalWorkspace(data, 'årsmöte södermalm');
    expect(svHits.map((h) => h.id)).toEqual(['ev-e-sv']);

    const leapHits = searchLocalWorkspace(data, '2028-02-29');
    expect(leapHits.length).toBe(2);
  });
});

describe('Technical audit regressions: DST/midnight, Quota & Legacy Backup v1', () => {
  it('keeps local date intact between 00:00 and 01:59 and across DST transitions', () => {
    // 00:30 local time (would shift to previous day under UTC in UTC+1/+2)
    const afterMidnightWinter = new Date(2027, 0, 15, 0, 30, 0);
    expect(getLocalTodayStr(afterMidnightWinter)).toBe('2027-01-15');
    expect(parseQuickCapture('Sen idé', afterMidnightWinter).date).toBe('2027-01-15');
    expect(buildRitualSnapshot({}, afterMidnightWinter).todayStr).toBe('2027-01-15');

    // Spring-forward and fall-back local midnight+01:30 dates (EU/Sweden DST dates 2027)
    const springDst = new Date(2027, 2, 28, 1, 30, 0);
    expect(getLocalTodayStr(springDst)).toBe('2027-03-28');
    expect(buildRitualSnapshot({}, springDst).tomorrowStr).toBe('2027-03-29');

    const fallDst = new Date(2027, 9, 31, 1, 30, 0);
    expect(getLocalTodayStr(fallDst)).toBe('2027-10-31');
    expect(buildRitualSnapshot({}, fallDst).tomorrowStr).toBe('2027-11-01');
  });

  it('identifies QuotaExceededError variants cleanly', () => {
    expect(isQuotaExceededError({ name: 'QuotaExceededError' })).toBe(true);
    expect(isQuotaExceededError({ name: 'NS_ERROR_DOM_QUOTA_REACHED' })).toBe(true);
    expect(isQuotaExceededError({ code: 22 })).toBe(true);
    expect(isQuotaExceededError({ code: 1014 })).toBe(true);
    expect(isQuotaExceededError({ name: 'AbortError' })).toBe(false);
    expect(isQuotaExceededError(null)).toBe(false);
  });

  it('imports legacy schemaVersion 1 / lifeatlas backup cleanly into loom schemaVersion 2 shape', () => {
    const legacyV1 = {
      schemaVersion: 1,
      user: { email: 'old@lifeatlas.app', name: 'Legacy User' },
      events: [{ id: 'ev-1', title: 'Fika', date: '2026-05-01', section: 'Socialize' }],
      moods: [
        { id: 'm-1', date: '2026-05-01', slot: 'morning', score: 3 },
        { id: 'm-2', date: '2026-05-01', slot: 'morning', score: 5 },
      ],
      media: [
        { id: 'img-ok', dataUrl: 'data:image/png;base64,iVBORw0KGgo=' },
        { id: 'img-svg', dataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' },
      ],
      calendarFeeds: [
        { id: 'f-ok', url: 'https://example.com/cal.ics' },
        { id: 'f-bad', url: 'javascript:alert(1)' },
      ],
    };

    const imported = importUserData('migrated@loom.local', legacyV1);
    expect(imported.user.email).toBe('migrated@loom.local');
    expect(imported.events[0].section).toBe('Activities');
    expect(imported.moods.length).toBe(1);
    expect(imported.moods[0].score).toBe(5);
    expect(imported.media.map((m) => m.id)).toEqual(['img-ok']);
    expect(imported.calendarFeeds.map((f) => f.id)).toEqual(['f-ok']);
  });
});

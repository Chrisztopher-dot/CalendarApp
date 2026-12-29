import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isBlockedHost,
  validateTargetUrl,
  fetchWithSafeRedirects,
  readResponseTextWithLimit,
} from '../server/icsProxy.mjs';
import { buildICSContent, parseICS } from '../src/services/icsUtils.js';
import {
  isSafeHttpUrl,
  isSafeImageDataUrl,
  importUserData,
  deleteUserData,
  getUserData,
  createItem,
  updateItem,
  upsertMoodEntry,
} from '../src/services/storage.js';
import { generateDemoData } from '../src/data/demoData.js';
import { getDaylightInfo } from '../src/data/swedishCalendarExtras.js';
import { resolveReminderHours, getPendingReminders } from '../src/services/reminderUtils.js';
import {
  encryptBackupObject,
  decryptBackupObject,
  compressJsonToGzipBlob,
  decompressGzipBlobToJson,
  isGzipCompressionSupported,
} from '../src/services/cryptoBackup.js';
import { createEncryptedSyncAdapter } from '../src/services/syncAdapter.js';
import { expandEventsForRange } from '../src/utils/recurrence.js';
import { capitalizeFirst, isSealedCapsule, getDefaultMoodSlot, stripMarkdown } from '../src/utils/formatters.js';

const dummyT = (key) => key;

// --- ICS Proxy SSRF protections ---
test('isBlockedHost blocks loopback, private, link-local, CGNAT, and IPv6-mapped addresses', () => {
  const blocked = [
    'localhost',
    'sub.localhost',
    'foo.local',
    'api.internal',
    '127.0.0.1',
    '127.5.5.5',
    '0.0.0.0',
    '10.0.0.1',
    '192.168.1.25',
    '172.16.0.1',
    '172.31.255.255',
    '169.254.169.254',
    '100.64.0.1',
    '::1',
    '[::1]',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '[::ffff:a9fe:a9fe]',
    'fe80::1',
    'fe90::1',
    'febf::1',
    'fc00::1',
    'fd12::1',
    'ff02::1',
    '64:ff9b::127.0.0.1',
    '64:ff9b::a9fe:a9fe',
    'localhost.',
    '',
  ];
  for (const host of blocked) {
    assert.equal(isBlockedHost(host), true, `Expected ${host} to be blocked`);
  }
  assert.equal(isBlockedHost('calendar.google.com'), false);
  assert.equal(isBlockedHost('fcalendar.example.com'), false);
  assert.equal(isBlockedHost('fd.example.com'), false);
  assert.equal(isBlockedHost('93.184.216.34'), false);
  assert.equal(validateTargetUrl('http://[::ffff:169.254.169.254]/latest/meta-data/'), null);
});

test('readResponseTextWithLimit enforces streaming byte cap on chunked bodies', async () => {
  const encoder = new TextEncoder();
  const makeStream = (chunks) =>
    new ReadableStream({
      start(controller) {
        chunks.forEach((c) => controller.enqueue(encoder.encode(c)));
        controller.close();
      },
    });

  const okText = await readResponseTextWithLimit({ body: makeStream(['BEGIN:VCALENDAR\n', 'END:VCALENDAR']) }, 100);
  assert.match(okText, /BEGIN:VCALENDAR/);

  await assert.rejects(
    () => readResponseTextWithLimit({ body: makeStream(['a'.repeat(40), 'b'.repeat(40)]) }, 50),
    (err) => err?.statusCode === 413
  );
});

test('validateTargetUrl enforces http/https and rejects credentials and private hosts', () => {
  assert.equal(validateTargetUrl('https://calendar.google.com/calendar/ical/test.ics')?.hostname, 'calendar.google.com');
  assert.equal(validateTargetUrl('file:///etc/passwd'), null);
  assert.equal(validateTargetUrl('javascript:alert(1)'), null);
  assert.equal(validateTargetUrl('https://user:pass@calendar.google.com/a.ics'), null);
  assert.equal(validateTargetUrl('http://127.0.0.1:8080/secret'), null);
  assert.equal(validateTargetUrl('not-a-url'), null);
});

test('fetchWithSafeRedirects rejects redirects to internal hosts', async () => {
  const mockFetch = async () => ({
    status: 302,
    headers: new Headers({ location: 'http://169.254.169.254/latest/meta-data/' }),
  });
  await assert.rejects(
    () => fetchWithSafeRedirects('https://example.com/cal.ics', mockFetch, true),
    /not allowed/i
  );
});

// --- ICS build/parse round-trip ---
test('buildICSContent and parseICS round-trip events safely', () => {
  const events = [
    {
      id: 'ev-1',
      title: 'Team Sync, Q4; Review',
      date: '2026-12-24',
      startTime: '09:30',
      endTime: '10:30',
      section: 'Work',
      description: 'Line 1\nLine 2',
    },
  ];
  const ics = buildICSContent(events);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /SUMMARY:Team Sync\\, Q4\\; Review/);

  const parsed = parseICS(ics);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'Team Sync, Q4; Review');
  assert.equal(parsed[0].date, '2026-12-24');
  assert.equal(parsed[0].startTime, '09:30');
  assert.equal(parsed[0].endTime, '10:30');
});

test('parseICS converts UTC Z timestamps to local date and time', () => {
  const utcIcs = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'SUMMARY:UTC Sync',
    'DTSTART:20260715T100000Z',
    'DTEND:20260715T110000Z',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const parsed = parseICS(utcIcs);
  const expectedStart = new Date(Date.UTC(2026, 6, 15, 10, 0, 0));
  const pad2 = (n) => String(n).padStart(2, '0');
  assert.equal(parsed.length, 1);
  assert.equal(
    parsed[0].date,
    `${expectedStart.getFullYear()}-${pad2(expectedStart.getMonth() + 1)}-${pad2(expectedStart.getDate())}`
  );
  assert.equal(
    parsed[0].startTime,
    `${pad2(expectedStart.getHours())}:${pad2(expectedStart.getMinutes())}`
  );
});

test('storage CRUD returns new array references immutably for React memoization', () => {
  const email = 'immutable-test@example.com';
  deleteUserData(email);

  createItem(email, 'events', { id: 'e1', title: 'First', date: '2026-12-29' });
  const snap1 = getUserData(email);
  updateItem(email, 'events', 'e1', { title: 'Updated' });
  const snap2 = getUserData(email);
  assert.notEqual(snap1.events, snap2.events);
  assert.equal(snap1.events[0].title, 'First');
  assert.equal(snap2.events[0].title, 'Updated');

  upsertMoodEntry(email, { date: '2026-12-29', slot: 'morning', score: 4 });
  const snap3 = getUserData(email);
  upsertMoodEntry(email, { date: '2026-12-29', slot: 'evening', score: 5 });
  const snap4 = getUserData(email);
  assert.notEqual(snap3.moods, snap4.moods);
  assert.equal(snap3.moods.length, 1);
  assert.equal(snap4.moods.length, 2);

  deleteUserData(email);
});

test('demo media placeholders pass isSafeImageDataUrl and survive backup import', () => {
  const demo = generateDemoData('demo-media-test@example.com');
  assert.ok(demo.media.length >= 2);
  for (const item of demo.media) {
    assert.equal(isSafeImageDataUrl(item.dataUrl), true);
    assert.equal(isSafeImageDataUrl(item.thumbnailUrl), true);
  }
  const imported = importUserData('demo-media-test@example.com', demo);
  assert.equal(imported.media.length, demo.media.length);
  deleteUserData('demo-media-test@example.com');
});

test('getDaylightInfo computes realistic Stockholm summer solar times for ISO date strings', () => {
  const info = getDaylightInfo('2026-06-21', 'stockholm');
  assert.equal(info.city, 'Stockholm');
  assert.match(info.sunrise, /^03:/);
  assert.match(info.sunset, /^22:/);
  assert.ok(info.daylightHours > 18 && info.daylightHours < 19.5);
});

// --- Storage safety ---
test('URL and image data URL validators block XSS vectors', () => {
  assert.equal(isSafeHttpUrl('https://example.com'), true);
  assert.equal(isSafeHttpUrl('http://example.com/test'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);

  assert.equal(isSafeImageDataUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafeImageDataUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeImageDataUrl('javascript:alert(1)'), false);
});

test('importUserData strips dangerous keys, SVG media, and unsafe feed URLs', () => {
  const email = 'unit-test@example.com';
  const payload = JSON.parse(`{
    "user": { "name": "Test" },
    "__proto__": { "polluted": true },
    "events": [{ "id": "e1", "title": "Hi", "section": "Socialize" }],
    "media": [
      { "id": "m1", "dataUrl": "data:image/png;base64,AAAA" },
      { "id": "m2", "dataUrl": "data:image/svg+xml;base64,PHN2Zz4=" }
    ],
    "calendarFeeds": [
      { "id": "f1", "url": "https://example.com/feed.ics" },
      { "id": "f2", "url": "javascript:alert(1)" }
    ]
  }`);

  const imported = importUserData(email, payload);
  assert.equal(({}).polluted, undefined);
  assert.equal(imported.events[0].section, 'Activities');
  assert.equal(imported.media.length, 1);
  assert.equal(imported.media[0].id, 'm1');
  assert.equal(imported.calendarFeeds.length, 1);
  assert.equal(imported.calendarFeeds[0].id, 'f1');
  assert.equal(getUserData(email).user.name, 'Test');

  deleteUserData(email);
  assert.equal(getUserData(email), null);
});

// --- Reminder utilities ---
test('resolveReminderHours clamps invalid or out-of-order hours cleanly', () => {
  assert.deepEqual(resolveReminderHours({}), { morning: 6, afternoon: 12, evening: 18 });
  assert.deepEqual(
    resolveReminderHours({ reminderHours: { morning: 9, afternoon: 7, evening: 25 } }),
    { morning: 9, afternoon: 9, evening: 23 }
  );
});

test('getPendingReminders respects customizable hours and overdue goals', () => {
  const now = new Date(2026, 11, 24, 8, 30, 0); // 08:30 local
  const userData = {
    settings: { reminderHours: { morning: 10, afternoon: 14, evening: 20 } },
    moods: [],
    goals: [
      { id: 'g1', title: 'Past goal', targetDate: '2026-12-20', completed: false },
      { id: 'g2', title: 'Today goal', targetDate: '2026-12-24', completed: false },
      { id: 'g3', title: 'Done goal', targetDate: '2026-12-20', completed: true },
    ],
  };

  const result = getPendingReminders(userData, dummyT, now);
  // Morning reminder is delayed until 10:00, so only g1 & g2 should appear
  assert.equal(result.count, 2);
  assert.equal(result.reminders[0].urgency, 'overdue');
  assert.equal(result.reminders[1].urgency, 'due');
});

// --- Recurrence & formatters ---
test('expandEventsForRange expands weekly events inside date range', () => {
  const events = [
    { id: 'rec-1', title: 'Workout', date: '2026-12-01', recurrence: 'weekly' },
  ];
  const expanded = expandEventsForRange(events, '2026-12-01', '2026-12-22');
  assert.deepEqual(
    expanded.map((e) => e.date),
    ['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22']
  );
});

test('formatter helpers handle capitalization, capsules, default mood slot, and markdown stripping', () => {
  assert.equal(capitalizeFirst('måndag'), 'Måndag');
  assert.equal(isSealedCapsule({ isCapsule: true, unlockDate: '2099-01-01' }, '2026-12-24'), true);
  assert.equal(isSealedCapsule({ isCapsule: true, unlockDate: '2020-01-01' }, '2026-12-24'), false);
  assert.equal(getDefaultMoodSlot([], '2026-12-24', new Date(2026, 11, 24, 9, 0)), 'morning');
  assert.equal(
    getDefaultMoodSlot([{ date: '2026-12-24', slot: 'morning' }], '2026-12-24', new Date(2026, 11, 24, 9, 0)),
    'afternoon'
  );
  assert.equal(stripMarkdown('# **Hello** `world`'), 'Hello world');
});

// --- Encrypted backup & gzip compression ---
test('encryptBackupObject and decryptBackupObject round-trip and reject wrong passphrase', async () => {
  const sample = { events: [{ id: '1', title: 'Secret meeting' }], notes: [] };
  const encrypted = await encryptBackupObject(sample, 'super-secret-pass');
  assert.equal(encrypted.encrypted, true);
  assert.equal(encrypted.alg, 'AES-GCM-PBKDF2-SHA256');

  const decrypted = await decryptBackupObject(encrypted, 'super-secret-pass');
  assert.deepEqual(decrypted, sample);

  await assert.rejects(() => decryptBackupObject(encrypted, 'wrong-passphrase'));
});

test('gzip backup compression round-trips and enforces decompressed cap', async () => {
  if (!isGzipCompressionSupported()) return;
  const sample = { notes: Array.from({ length: 50 }, (_, i) => ({ id: i, text: 'hello world '.repeat(20) })) };
  const blob = await compressJsonToGzipBlob(sample);
  const rawLen = JSON.stringify(sample).length;
  assert.ok(blob.size < rawLen, 'Expected gzip output to be smaller than raw JSON');

  const restored = await decompressGzipBlobToJson(blob);
  assert.deepEqual(restored, sample);

  await assert.rejects(
    () => decompressGzipBlobToJson(blob, 64),
    /maximum allowed size/i
  );
});

// --- E2E-encrypted multi-device sync adapter ---
test('createEncryptedSyncAdapter uploads only ciphertext and pulls decrypted data', async () => {
  const remote = new Map();
  const adapter = createEncryptedSyncAdapter({
    upload: async (id, envelope) => {
      remote.set(id, envelope);
    },
    download: async (id) => remote.get(id) || null,
  });

  const payload = { user: { name: 'Atlas' }, moods: [{ score: 5 }] };
  await adapter.pushSnapshot('acct-1', payload, 'strong-sync-pass');

  const stored = remote.get('acct-1');
  assert.equal(stored.payload.encrypted, true);
  assert.equal(JSON.stringify(stored).includes('Atlas'), false);

  const pulled = await adapter.pullSnapshot('acct-1', 'strong-sync-pass');
  assert.deepEqual(pulled.data, payload);

  const missing = await adapter.pullSnapshot('does-not-exist', 'strong-sync-pass');
  assert.equal(missing, null);
});

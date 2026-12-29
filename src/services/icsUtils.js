/**
 * .ics (iCalendar) Export & Import utilities for Loom
 */

import { getLocalTodayStr } from '../utils/formatters.js';

const VALID_SECTIONS = new Set(['Work', 'Health', 'Activities', 'Hobbies', 'Production']);
const MAX_ICS_TEXT_LENGTH = 5 * 1024 * 1024; // 5 MB
const MAX_PARSED_EVENTS = 5000;
const MAX_TITLE_LENGTH = 300;
const MAX_DESCRIPTION_LENGTH = 5000;
const MAX_URL_LENGTH = 1000;

function stripControlChars(text = '') {
  // Keep \n (0x0A) and \t (0x09); strip NUL and other ASCII control characters
  // eslint-disable-next-line no-control-regex
  return String(text).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]+/g, '');
}

function sanitizeEventUrl(rawUrl) {
  const cleaned = stripControlChars(rawUrl).trim().slice(0, MAX_URL_LENGTH);
  if (!cleaned) return '';
  try {
    const parsed = new URL(cleaned);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || parsed.username || parsed.password) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

function sanitizeUID(uid) {
  return String(uid || `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[\r\n\s;:,]+/g, '');
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function escapeICS(text = '') {
  return String(text)
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function unescapeICS(text = '') {
  return stripControlChars(
    String(text)
      .replace(/\\n/gi, '\n')
      .replace(/\\,/g, ',')
      .replace(/\\;/g, ';')
      .replace(/\\\\/g, '\\')
  );
}

function toICSDateTime(dateStr, timeStr = '09:00') {
  const cleanDate = (dateStr || '').replace(/-/g, '');
  const [h = '09', m = '00'] = (timeStr || '09:00').split(':');
  return `${cleanDate}T${pad2(h)}${pad2(m)}00`;
}

function parseICSDate(raw) {
  if (!raw) return { date: '', time: '' };
  const trimmed = raw.trim();
  const isUtc = /Z$/i.test(trimmed);
  const value = trimmed.replace(/Z$/i, '');
  // Date-only: YYYYMMDD
  if (/^\d{8}$/.test(value)) {
    return {
      date: `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`,
      time: '',
    };
  }
  // Date-time: YYYYMMDDTHHMMSS
  const match = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(?:(\d{2}))?/);
  if (match) {
    if (isUtc) {
      const dt = new Date(
        Date.UTC(
          Number(match[1]),
          Number(match[2]) - 1,
          Number(match[3]),
          Number(match[4]),
          Number(match[5]),
          Number(match[6] || 0)
        )
      );
      if (!Number.isNaN(dt.getTime())) {
        return {
          date: `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`,
          time: `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`,
        };
      }
    }
    return {
      date: `${match[1]}-${match[2]}-${match[3]}`,
      time: `${match[4]}:${match[5]}`,
    };
  }
  return { date: '', time: '' };
}

export function buildICSContent(events = []) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Loom//Personal OS//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

  for (const ev of events) {
    if (!ev || !ev.date) continue;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${sanitizeUID(ev.id)}@loom`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${toICSDateTime(ev.date, ev.startTime || '09:00')}`);
    lines.push(`DTEND:${toICSDateTime(ev.date, ev.endTime || '10:00')}`);
    lines.push(`SUMMARY:${escapeICS(ev.title || 'Event')}`);
    if (ev.description) {
      lines.push(`DESCRIPTION:${escapeICS(ev.description)}`);
    }
    if (ev.section) {
      lines.push(`CATEGORIES:${escapeICS(ev.section)}`);
    }
    if (ev.recurrence && ev.recurrence !== 'none') {
      const freq = ev.recurrence.toUpperCase();
      let rrule = `FREQ=${freq}`;
      if (ev.recurrenceEnd) {
        rrule += `;UNTIL=${ev.recurrenceEnd.replace(/-/g, '')}T235959Z`;
      }
      lines.push(`RRULE:${rrule}`);
    }
    if (Array.isArray(ev.excludedDates) && ev.excludedDates.length > 0) {
      const exdates = ev.excludedDates
        .filter(Boolean)
        .map((d) => toICSDateTime(d, ev.startTime || '09:00'))
        .join(',');
      if (exdates) lines.push(`EXDATE:${exdates}`);
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function exportEventsToICS(events = [], filename) {
  const content = buildICSContent(events);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `loom_calendar_${getLocalTodayStr()}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseICS(icsText = '') {
  if (!icsText || typeof icsText !== 'string') return [];
  if (icsText.length > MAX_ICS_TEXT_LENGTH) {
    throw new Error('Calendar file exceeds maximum allowed size.');
  }

  // Unfold RFC 5545 folded lines
  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);

  const events = [];
  /** @type {any} */
  let current = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line === 'BEGIN:VEVENT') {
      current = {
        title: '',
        date: '',
        startTime: '09:00',
        endTime: '10:00',
        section: 'Activities',
        description: '',
        recurrence: 'none',
        recurrenceEnd: '',
        excludedDates: [],
      };
      continue;
    }

    if (line === 'END:VEVENT' && current) {
      if (current.date && current.title) {
        events.push(current);
        if (events.length >= MAX_PARSED_EVENTS) break;
      }
      current = null;
      continue;
    }

    if (!current) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const left = line.slice(0, colonIdx);
    const value = line.slice(colonIdx + 1);
    const key = left.split(';')[0].toUpperCase();

    if (key === 'SUMMARY') {
      current.title = unescapeICS(value).slice(0, MAX_TITLE_LENGTH);
    } else if (key === 'DESCRIPTION') {
      current.description = unescapeICS(value).slice(0, MAX_DESCRIPTION_LENGTH);
    } else if (key === 'URL') {
      const safeUrl = sanitizeEventUrl(unescapeICS(value));
      if (safeUrl) current.url = safeUrl;
    } else if (key === 'DTSTART') {
      const parsed = parseICSDate(value);
      if (parsed.date) current.date = parsed.date;
      if (parsed.time) current.startTime = parsed.time;
    } else if (key === 'DTEND') {
      const parsed = parseICSDate(value);
      if (parsed.time) current.endTime = parsed.time;
    } else if (key === 'CATEGORIES') {
      const cat = unescapeICS(value.split(',')[0].trim());
      if (VALID_SECTIONS.has(cat)) current.section = cat;
    } else if (key === 'RRULE') {
      const parts = Object.fromEntries(
        value.split(';').map((pair) => {
          const [k, v] = pair.split('=');
          return [(k || '').toUpperCase(), (v || '').trim()];
        })
      );
      const freq = (parts.FREQ || '').toLowerCase();
      if (freq === 'daily' || freq === 'weekly' || freq === 'monthly') {
        current.recurrence = freq;
      }
      if (parts.UNTIL) {
        const until = parseICSDate(parts.UNTIL);
        if (until.date) current.recurrenceEnd = until.date;
      }
    } else if (key === 'EXDATE') {
      const dates = value
        .split(',')
        .map((v) => parseICSDate(v).date)
        .filter(Boolean);
      current.excludedDates.push(...dates);
    }
  }

  return events;
}

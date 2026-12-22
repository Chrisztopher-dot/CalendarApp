import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  format,
  isAfter,
  isBefore,
  parseISO,
} from 'date-fns';

const MAX_EMITTED_OCCURRENCES = 366;

/**
 * Expand recurring events within [rangeStartStr, rangeEndStr] (inclusive, YYYY-MM-DD).
 * Fast-forwards efficiently past rangeStart so long-running daily/weekly events
 * continue to appear across multiple years.
 */
export function expandEventsForRange(events = [], rangeStartStr, rangeEndStr) {
  if (!Array.isArray(events) || events.length === 0) return [];

  const rangeStart = parseISO(rangeStartStr);
  const rangeEnd = parseISO(rangeEndStr);
  if (Number.isNaN(rangeStart.getTime()) || Number.isNaN(rangeEnd.getTime())) return [];

  const result = [];

  for (const ev of events) {
    if (!ev || !ev.date) continue;

    const recurrence = ev.recurrence || 'none';
    if (recurrence === 'none') {
      if (ev.date >= rangeStartStr && ev.date <= rangeEndStr) {
        result.push(ev);
      }
      continue;
    }

    const eventStart = parseISO(ev.date);
    if (Number.isNaN(eventStart.getTime())) continue;

    const recurrenceEnd = ev.recurrenceEnd ? parseISO(ev.recurrenceEnd) : null;
    const hardEnd =
      recurrenceEnd && !Number.isNaN(recurrenceEnd.getTime()) && isBefore(recurrenceEnd, rangeEnd)
        ? recurrenceEnd
        : rangeEnd;

    if (isAfter(eventStart, hardEnd)) continue;

    // Fast-forward step index to just before/at rangeStart
    let count = 0;
    if (isBefore(eventStart, rangeStart)) {
      if (recurrence === 'daily') {
        count = Math.max(0, differenceInCalendarDays(rangeStart, eventStart) - 1);
      } else if (recurrence === 'weekly') {
        count = Math.max(0, Math.floor(differenceInCalendarDays(rangeStart, eventStart) / 7) - 1);
      } else if (recurrence === 'monthly') {
        count = Math.max(0, differenceInCalendarMonths(rangeStart, eventStart) - 1);
      }
    }

    const getOccurrenceDate = (step) => {
      if (recurrence === 'daily') return addDays(eventStart, step);
      if (recurrence === 'weekly') return addWeeks(eventStart, step);
      if (recurrence === 'monthly') return addMonths(eventStart, step);
      return null;
    };

    const excluded = new Set(Array.isArray(ev.excludedDates) ? ev.excludedDates : []);
    let cursor = getOccurrenceDate(count);
    let emitted = 0;

    while (cursor && !isAfter(cursor, hardEnd) && emitted < MAX_EMITTED_OCCURRENCES) {
      if (!isBefore(cursor, rangeStart)) {
        const occDate = format(cursor, 'yyyy-MM-dd');
        if (!excluded.has(occDate)) {
          const isFirst = occDate === ev.date;
          result.push({
            ...ev,
            date: occDate,
            id: isFirst ? ev.id : `${ev.id}__${occDate}`,
            isRecurringInstance: !isFirst,
            originalEvent: ev,
          });
          emitted += 1;
        }
      }

      count += 1;
      cursor = getOccurrenceDate(count);
    }
  }

  return result;
}

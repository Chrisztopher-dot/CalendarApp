import { addDays, addMonths, addWeeks, format, isAfter, isBefore, parseISO } from 'date-fns';

const MAX_OCCURRENCES = 366;

/**
 * Expand recurring events within [rangeStartStr, rangeEndStr] (inclusive, YYYY-MM-DD).
 * Non-recurring events are kept as-is.
 * Recurring instances include `originalEvent` pointing to the master event
 * so clicking any occurrence opens the master event for editing/deletion.
 */
export function expandEventsForRange(events = [], rangeStartStr, rangeEndStr) {
  if (!Array.isArray(events) || events.length === 0) return [];

  const rangeStart = parseISO(rangeStartStr);
  const rangeEnd = parseISO(rangeEndStr);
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

    const excluded = new Set(Array.isArray(ev.excludedDates) ? ev.excludedDates : []);
    let cursor = eventStart;
    let count = 0;

    while (!isAfter(cursor, hardEnd) && count < MAX_OCCURRENCES) {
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
        }
      }

      count += 1;
      if (recurrence === 'daily') {
        cursor = addDays(cursor, 1);
      } else if (recurrence === 'weekly') {
        cursor = addWeeks(cursor, 1);
      } else if (recurrence === 'monthly') {
        cursor = addMonths(eventStart, count);
      } else {
        break;
      }
    }
  }

  return result;
}

import { addDays, format, getDay, getISOWeek, startOfYear, endOfYear, eachDayOfInterval, parseISO } from 'date-fns';
import { getDayCalendarInfo } from './calendarHolidays.js';

function toLocalDate(date) {
  if (date instanceof Date) return date;
  if (typeof date === 'string') {
    const parsed = parseISO(date);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date(date);
}

function getStockholmOffsetHours(date) {
  try {
    const noonUtc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0));
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Stockholm',
      timeZoneName: 'shortOffset',
    }).formatToParts(noonUtc);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    const m = tzPart.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
    if (m) {
      const sign = m[1] === '-' ? -1 : 1;
      return sign * (Number(m[2]) + Number(m[3] || 0) / 60);
    }
  } catch {
    // Fallback to CET/CEST approximation if Intl timeZone is unavailable
  }
  return -date.getTimezoneOffset() / 60;
}

export const NORDIC_CITIES = {
  stockholm: { name: 'Stockholm', lat: 59.3293, lon: 18.0686 },
  gothenburg: { name: 'Göteborg', lat: 57.7089, lon: 11.9746 },
  malmo: { name: 'Malmö', lat: 55.605, lon: 13.0038 },
  umea: { name: 'Umeå', lat: 63.8258, lon: 20.263 },
};

/**
 * Compute approximate sunrise, sunset, and daylight duration for a Nordic city.
 * Uses solar declination and the standard sunrise equation (-0.833 deg zenith).
 */
export function getDaylightInfo(date, cityKey = 'stockholm') {
  const city = NORDIC_CITIES[cityKey] || NORDIC_CITIES.stockholm;
  const d = toLocalDate(date);
  const start = new Date(Date.UTC(d.getFullYear(), 0, 0));
  const diff = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - start.getTime();
  const dayOfYear = Math.floor(diff / 86400000);

  const deg2rad = Math.PI / 180;
  const rad2deg = 180 / Math.PI;

  const latRad = city.lat * deg2rad;
  // Solar declination (radians)
  const decl = 23.44 * deg2rad * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  const zenith = 90.833 * deg2rad;
  const cosH = (Math.cos(zenith) - Math.sin(latRad) * Math.sin(decl)) / (Math.cos(latRad) * Math.cos(decl));

  // Midnight sun or polar night clamping
  if (cosH <= -1) {
    return { city: city.name, sunrise: '00:00', sunset: '23:59', daylightHours: 24, daylightLabel: '24h 0m' };
  }
  if (cosH >= 1) {
    return { city: city.name, sunrise: '—', sunset: '—', daylightHours: 0, daylightLabel: '0h 0m' };
  }

  const halfDayHours = (Math.acos(cosH) * rad2deg) / 15;
  const daylightHours = halfDayHours * 2;

  // Approximate equation of time (minutes)
  const B = ((2 * Math.PI) / 365) * (dayOfYear - 81);
  const eotMin = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);

  // Use actual Europe/Stockholm UTC offset (CET UTC+1 / CEST UTC+2) regardless of user browser timezone
  const tzOffsetHours = getStockholmOffsetHours(d);
  const solarNoon = 12 + tzOffsetHours - city.lon / 15 - eotMin / 60;

  const fmtTime = (h) => {
    const wrapped = ((h % 24) + 24) % 24;
    const hh = Math.floor(wrapped);
    const mm = Math.round((wrapped - hh) * 60);
    const finalH = mm === 60 ? (hh + 1) % 24 : hh;
    const finalM = mm === 60 ? 0 : mm;
    return `${String(finalH).padStart(2, '0')}:${String(finalM).padStart(2, '0')}`;
  };

  const hours = Math.floor(daylightHours);
  const mins = Math.round((daylightHours - hours) * 60);

  return {
    city: city.name,
    sunrise: fmtTime(solarNoon - halfDayHours),
    sunset: fmtTime(solarNoon + halfDayHours),
    daylightHours: Number(daylightHours.toFixed(1)),
    daylightLabel: `${hours}h ${mins}m`,
  };
}

/**
 * Swedish official Flag Days (Flaggdagar) and notable cultural days (Högtidsdagar).
 */
const FIXED_FLAG_DAYS = {
  '01-01': { label: 'Nyårsdagen', type: 'flag' },
  '01-28': { label: 'Konungens namnsdag', type: 'flag' },
  '03-12': { label: 'Kronprinsessans namnsdag', type: 'flag' },
  '04-30': { label: 'Konungens födelsedag', type: 'flag' },
  '05-01': { label: 'Första maj', type: 'flag' },
  '05-29': { label: 'Veterandagen', type: 'flag' },
  '06-06': { label: 'Sveriges nationaldag', type: 'flag' },
  '07-14': { label: 'Kronprinsessans födelsedag', type: 'flag' },
  '08-08': { label: 'Drottningens namnsdag', type: 'flag' },
  '10-24': { label: 'FN-dagen', type: 'flag' },
  '11-06': { label: 'Gustav Adolfsdagen', type: 'flag' },
  '12-10': { label: 'Nobeldagen', type: 'flag' },
  '12-23': { label: 'Drottningens födelsedag', type: 'flag' },
  '12-25': { label: 'Juldagen', type: 'flag' },
};

const FIXED_CULTURAL_DAYS = {
  '02-14': { label: 'Alla hjärtans dag', emoji: '❤️' },
  '03-25': { label: 'Våffeldagen', emoji: '🧇' },
  '05-25': { label: 'Mors dag (ungefär)', emoji: '💐' },
  '10-04': { label: 'Kanelbullens dag', emoji: '🥐' },
  '12-13': { label: 'Luciadagen', emoji: '🕯️' },
};

export function getSwedishExtraMarkers(date) {
  const d = toLocalDate(date);
  const key = format(d, 'MM-dd');
  return {
    flagDay: FIXED_FLAG_DAYS[key] || null,
    culturalDay: FIXED_CULTURAL_DAYS[key] || null,
    isoWeek: getISOWeek(d),
  };
}

/**
 * Find Swedish bridge days (klämdagar) in a given year:
 * - A non-holiday weekday sandwiched between a red day (or holiday) and a weekend.
 */
export function getKlamdagar(year) {
  const start = startOfYear(new Date(year, 0, 1));
  const end = endOfYear(new Date(year, 11, 31));
  const days = eachDayOfInterval({ start, end });
  const results = [];

  for (const day of days) {
    const dow = getDay(day); // 0 = Sun, 6 = Sat
    if (dow === 0 || dow === 6) continue;

    const info = getDayCalendarInfo(day, 'sv');
    if (info.isRedDay) continue;

    const prev = addDays(day, -1);
    const next = addDays(day, 1);
    const prevInfo = getDayCalendarInfo(prev, 'sv');
    const nextInfo = getDayCalendarInfo(next, 'sv');

    const prevOff = getDay(prev) === 0 || getDay(prev) === 6 || prevInfo.isRedDay;
    const nextOff = getDay(next) === 0 || getDay(next) === 6 || nextInfo.isRedDay;

    if (prevOff && nextOff) {
      const reason = prevInfo.holiday || nextInfo.holiday || 'Röd dag';
      results.push({
        date: format(day, 'yyyy-MM-dd'),
        label: `Klämdag (${reason})`,
        week: getISOWeek(day),
      });
    }
  }

  return results;
}

import { getSwedishDayInfo } from './swedishCalendar.js';
import { getUSDayInfo } from './usHolidays.js';

export function getDayCalendarInfo(date, lang = 'sv') {
  if (lang === 'en') {
    const info = getUSDayInfo(date);
    return {
      ...info,
      flag: '🇺🇸',
      holidayTypeLabel: info.isRedDay ? 'Federal Holiday' : info.isEve ? 'Observance' : null,
    };
  }
  if (lang === 'sv') {
    const info = getSwedishDayInfo(date);
    return {
      ...info,
      flag: '🇸🇪',
      holidayTypeLabel: info.isRedDay ? 'Röd dag' : info.isEve ? 'Afton' : null,
    };
  }
  // Neutral calendar metadata for other locales (no mismatched country holidays/flags)
  const d = date instanceof Date ? date : new Date(date);
  return {
    holiday: null,
    nameDay: null,
    isRedDay: d.getDay() === 0,
    isEve: false,
    flag: null,
    holidayTypeLabel: null,
  };
}

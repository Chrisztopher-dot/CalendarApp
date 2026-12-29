import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { getDaylightInfo, NORDIC_CITIES } from '../data/swedishCalendarExtras.js';

const ThemeContext = createContext();
const STORAGE_KEY = 'loom_theme';
const LEGACY_STORAGE_KEY = 'lifeatlas_theme';
const CITY_STORAGE_KEY = 'loom_solar_city';

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      if (!localStorage.getItem(STORAGE_KEY)) {
        localStorage.setItem(STORAGE_KEY, saved);
      }
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function getInitialCity() {
  try {
    const saved = localStorage.getItem(CITY_STORAGE_KEY);
    if (saved && NORDIC_CITIES[saved]) return saved;
  } catch {
    // ignore storage errors
  }
  return 'stockholm';
}

function getCurrentSeason() {
  const m = new Date().getMonth(); // 0=Jan .. 11=Dec
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 7) return 'summer';
  if (m >= 8 && m <= 10) return 'autumn';
  return 'winter';
}

function parseMinutes(hhmm) {
  if (!hhmm || hhmm === '—') return null;
  const parts = String(hhmm).split(':');
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

/**
 * Determine solar ambient phase from real Nordic sunrise/sunset times:
 * - 'morning': around dawn / morning light (sunrise-45m .. 12:00)
 * - 'afternoon': crisp/warm daylight (12:00 .. sunset-30m)
 * - 'dusk': golden/twilight transition (sunset-30m .. sunset+45m)
 * - 'night': deep calm slate after sunset
 */
export function computeSolarPhase(now = new Date(), cityKey = 'stockholm') {
  const daylight = getDaylightInfo(now, cityKey);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const riseMin = parseMinutes(daylight.sunrise);
  const setMin = parseMinutes(daylight.sunset);

  if (riseMin === null || setMin === null) {
    return {
      phase: daylight.daylightHours >= 20 ? 'afternoon' : 'night',
      daylight,
    };
  }

  let phase;
  if (nowMin >= Math.max(0, riseMin - 45) && nowMin < 12 * 60) {
    phase = 'morning';
  } else if (nowMin >= 12 * 60 && nowMin < Math.max(12 * 60, setMin - 30)) {
    phase = 'afternoon';
  } else if (nowMin >= Math.max(0, setMin - 30) && nowMin <= Math.min(24 * 60, setMin + 45)) {
    phase = 'dusk';
  } else {
    phase = 'night';
  }

  return { phase, daylight };
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme);
  const [solarCity, setSolarCityState] = useState(getInitialCity);
  const [nowTick, setNowTick] = useState(() => new Date());
  const season = getCurrentSeason();

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 10 * 60 * 1000);
    return () => window.clearInterval(id);
  }, []);

  const { phase: solarPhase, daylight } = useMemo(
    () => computeSolarPhase(nowTick, solarCity),
    [nowTick, solarCity]
  );

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.season = season;
    root.dataset.solarPhase = solarPhase;
    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
    }
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme, season, solarPhase]);

  const setTheme = useCallback((next) => {
    if (next === 'light' || next === 'dark') {
      setThemeState(next);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setSolarCity = useCallback((nextCity) => {
    if (!nextCity || !NORDIC_CITIES[nextCity]) return;
    setSolarCityState(nextCity);
    try {
      localStorage.setItem(CITY_STORAGE_KEY, nextCity);
    } catch {
      // ignore storage errors
    }
  }, []);

  const contextValue = useMemo(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      isLight: theme === 'light',
      season,
      solarPhase,
      solarCity,
      setSolarCity,
      daylight,
    }),
    [theme, setTheme, toggleTheme, season, solarPhase, solarCity, setSolarCity, daylight]
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

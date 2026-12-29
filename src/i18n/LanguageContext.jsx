import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { translations } from './translations.js';
import { sv } from 'date-fns/locale/sv';
import { enUS } from 'date-fns/locale/en-US';

const LanguageContext = createContext();

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem('loom_lang') || localStorage.getItem('lifeatlas_lang');
      if (saved === 'sv' || saved === 'en') {
        if (!localStorage.getItem('loom_lang')) {
          localStorage.setItem('loom_lang', saved);
        }
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'sv';
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    const current = translations[lang] || translations.sv;
    if (current?.app?.title && current?.app?.tagline) {
      document.title = `${current.app.title} | ${current.app.tagline}`;
    }
  }, [lang]);

  const setLang = useCallback((newLang) => {
    setLangState(newLang);
    try {
      localStorage.setItem('loom_lang', newLang);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Helper to retrieve nested keys like 'nav.calendar'
  const t = useCallback((path) => {
    const keys = path.split('.');
    let current = translations[lang] || translations.sv;
    for (const key of keys) {
      if (current && current[key] !== undefined) {
        current = current[key];
      } else {
        // Fallback to Swedish
        let fallback = translations.sv;
        for (const fKey of keys) {
          fallback = fallback?.[fKey];
        }
        return fallback || path;
      }
    }
    return current;
  }, [lang]);

  const dateLocale = lang === 'en' ? enUS : sv;
  const contextValue = useMemo(
    () => ({ lang, setLang, t, dateLocale }),
    [lang, setLang, t, dateLocale]
  );

  return (
    <LanguageContext.Provider value={contextValue}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}

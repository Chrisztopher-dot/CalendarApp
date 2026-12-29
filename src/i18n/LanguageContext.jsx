import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { translations, loadLocaleTranslations } from './translations.js';
import { SUPPORTED_LANGUAGES, LANGUAGE_CODES, getLanguageInfo } from './languages.js';

const LanguageContext = createContext();

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem('loom_lang') || localStorage.getItem('lifeatlas_lang');
      if (saved && LANGUAGE_CODES.has(saved)) {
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

  // `sv` and `en` are bundled eagerly; extra locales load on demand when selected
  const [loadedDicts, setLoadedDicts] = useState(() => ({ ...translations }));

  useEffect(() => {
    if (loadedDicts[lang]) return undefined;
    let cancelled = false;
    loadLocaleTranslations(lang)
      .then((dict) => {
        if (!cancelled && dict) {
          setLoadedDicts((prev) => (prev[lang] ? prev : { ...prev, [lang]: dict }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [lang, loadedDicts]);

  const languageInfo = useMemo(() => getLanguageInfo(lang), [lang]);

  useEffect(() => {
    document.documentElement.lang = languageInfo.bcp47;
    const current = loadedDicts[lang] || loadedDicts.en || loadedDicts.sv;
    if (current?.app?.title && current?.app?.tagline) {
      document.title = `${current.app.title} | ${current.app.tagline}`;
    }
  }, [lang, languageInfo.bcp47, loadedDicts]);

  const setLang = useCallback((newLang) => {
    if (!LANGUAGE_CODES.has(newLang)) return;
    setLangState(newLang);
    try {
      localStorage.setItem('loom_lang', newLang);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Retrieve nested keys like 'nav.calendar' with fallback chain: active -> en -> sv -> path
  // Optional `vars` replaces `{key}` placeholders in translated strings.
  const t = useCallback((path, vars) => {
    const keys = path.split('.');
    const lookup = (dict) => {
      let cur = dict;
      for (const key of keys) {
        if (cur && cur[key] !== undefined) {
          cur = cur[key];
        } else {
          return undefined;
        }
      }
      return cur;
    };

    const resolve = (val) => {
      if (typeof val === 'string' && vars) {
        return val.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
      }
      return val;
    };

    const primary = lookup(loadedDicts[lang]);
    if (primary !== undefined) return resolve(primary);

    const enFallback = lookup(loadedDicts.en);
    if (enFallback !== undefined) return resolve(enFallback);

    const svFallback = lookup(loadedDicts.sv);
    if (svFallback !== undefined) return resolve(svFallback);

    return path;
  }, [lang, loadedDicts]);

  const dateLocale = languageInfo.dateLocale;
  const bcp47 = languageInfo.bcp47;

  const contextValue = useMemo(
    () => ({
      lang,
      setLang,
      t,
      dateLocale,
      bcp47,
      languageInfo,
      supportedLanguages: SUPPORTED_LANGUAGES,
    }),
    [lang, setLang, t, dateLocale, bcp47, languageInfo]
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

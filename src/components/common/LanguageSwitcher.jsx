import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';

export default function LanguageSwitcher({ compact = false, align = 'right', direction = 'down' }) {
  const { lang, setLang, languageInfo, supportedLanguages } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={compact ? languageInfo.label : `${languageInfo.shortLabel} — ${languageInfo.label}`}
        title={languageInfo.label}
        className={`flex items-center gap-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition whitespace-nowrap ${
          compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
        }`}
      >
        <span aria-hidden="true">{languageInfo.flag}</span>
        {!compact && <span>{languageInfo.shortLabel}</span>}
        <ChevronDown className={`w-3 h-3 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select language"
          className={`loom-glass absolute ${align === 'left' ? 'left-0' : 'right-0'} ${
            direction === 'up' ? 'bottom-full mb-1.5' : 'mt-1.5'
          } w-44 rounded-lg p-1 z-50 animate-fade-in`}
        >
          {supportedLanguages.map((item) => {
            const active = item.code === lang;
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setLang(item.code);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition ${
                  active
                    ? 'bg-sky-500/15 text-sky-400 font-semibold'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span>{item.flag}</span>
                  <span className="truncate">{item.label}</span>
                </span>
                {active && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

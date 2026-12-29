import React, { useMemo } from 'react';
import { Cpu, ShieldCheck } from 'lucide-react';
import { generateOnDeviceInsights } from '../../services/analyticsEngine.js';
import { useLanguage } from '../../i18n/LanguageContext.jsx';

export default function OnDeviceInsightsCard({ moods = [], events = [], habits = [], settings = {} }) {
  const { t, lang } = useLanguage();

  const insights = useMemo(
    () => generateOnDeviceInsights({ moods, events, habits, settings }, t),
    [moods, events, habits, settings, t]
  );

  return (
    <div className="bento-tile rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sky-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Cpu className="w-4 h-4" />
            <span>{t('insights.title')}</span>
          </div>
          <p className="text-xs text-slate-400">{t('insights.subtitle')}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1 rounded-full bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 whitespace-nowrap">
          <ShieldCheck className="w-3 h-3" />
          <span>{t('insights.badge')}</span>
        </span>
      </div>

      {insights.length === 0 ? (
        <p className="text-xs text-slate-500 py-4 text-center">{t('insights.empty')}</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {insights.map((ins) => (
            <div
              key={ins.id}
              className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="text-xl flex-shrink-0 mt-0.5">{ins.emoji}</span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white leading-snug">
                    {ins.titleKey ? t(ins.titleKey, ins.params) : (lang === 'sv' ? ins.titleSv : ins.titleEn)}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    {ins.detailKey ? t(ins.detailKey, ins.params) : (lang === 'sv' ? ins.detailSv : ins.detailEn)}
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-lg border whitespace-nowrap flex-shrink-0 ${
                  ins.positive
                    ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30'
                    : 'bg-rose-950/60 text-rose-300 border-rose-500/30'
                }`}
              >
                {ins.metric}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

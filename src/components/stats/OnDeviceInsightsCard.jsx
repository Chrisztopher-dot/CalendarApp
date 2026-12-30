import React, { useEffect, useState } from 'react';
import { Cpu, ShieldCheck } from 'lucide-react';
import { computeInsightsAsync } from '../../services/computeWorkerClient.ts';
import { useLanguage } from '../../i18n/LanguageContext.jsx';

export default function OnDeviceInsightsCard({ moods = [], events = [], habits = [], settings = {} }) {
  const { t, lang } = useLanguage();
  const [insights, setInsights] = useState([]);

  useEffect(() => {
    let cancelled = false;
    computeInsightsAsync({ moods, events, habits, settings }, t)
      .then((results) => {
        if (!cancelled) setInsights(Array.isArray(results) ? results : []);
      })
      .catch(() => {
        if (!cancelled) setInsights([]);
      });
    return () => {
      cancelled = true;
    };
  }, [moods, events, habits, settings, t]);

  return (
    <div className="bento-tile rounded-xl p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-slate-400 text-[11px] font-medium uppercase tracking-wider mb-1">
            <Cpu className="w-3.5 h-3.5 text-sky-400" strokeWidth={1.6} />
            <span>{t('insights.title')}</span>
          </div>
          <p className="text-xs text-slate-400">{t('insights.subtitle')}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[10px] font-medium px-2.5 py-1 rounded-md bg-emerald-950/60 border border-emerald-500/25 text-emerald-300 whitespace-nowrap">
          <ShieldCheck className="w-3 h-3" strokeWidth={1.6} />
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
              className="p-4 rounded-lg bg-slate-950/50 border border-slate-800/80 flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white leading-snug">
                  {ins.titleKey ? t(ins.titleKey, ins.params) : (lang === 'sv' ? ins.titleSv : ins.titleEn)}
                </div>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  {ins.detailKey ? t(ins.detailKey, ins.params) : (lang === 'sv' ? ins.detailSv : ins.detailEn)}
                </p>
              </div>
              <span
                className={`text-xs font-mono tabular-nums font-medium px-2 py-0.5 rounded-md border whitespace-nowrap flex-shrink-0 ${
                  ins.positive
                    ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/25'
                    : 'bg-rose-950/60 text-rose-300 border-rose-500/25'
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

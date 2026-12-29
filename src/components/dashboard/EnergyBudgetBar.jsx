import React from 'react';
import { BatteryCharging, BatteryWarning, Zap } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';

const STATUS_STYLES = {
  light: {
    pill: 'bg-slate-800/80 text-slate-300 border-slate-700/60',
    bar: 'bg-sky-500',
  },
  balanced: {
    pill: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30',
    bar: 'bg-emerald-500',
  },
  high: {
    pill: 'bg-amber-950/60 text-amber-300 border-amber-500/30',
    bar: 'bg-amber-500',
  },
  overloaded: {
    pill: 'bg-rose-950/60 text-rose-300 border-rose-500/35',
    bar: 'bg-rose-500',
  },
};

export default function EnergyBudgetBar({ budget, title, compact = false }) {
  const { t } = useLanguage();
  if (!budget) return null;

  const status = budget.status || (budget.isOverloaded ? 'overloaded' : 'balanced');
  const style = STATUS_STYLES[status] || STATUS_STYLES.balanced;
  const cap = budget.capacity || budget.weeklyCapacity || 4;
  const drainPct = Math.min(100, Math.round((budget.drainingHours / cap) * 100));
  const energizePct = Math.min(100, Math.round((budget.energizingHours / cap) * 100));

  const statusLabel =
    status === 'overloaded'
      ? t('energy.overloaded')
      : status === 'high'
      ? t('energy.high')
      : status === 'balanced'
      ? t('energy.balanced')
      : t('energy.light');

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {budget.isOverloaded ? (
            <BatteryWarning className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" strokeWidth={1.6} />
          ) : (
            <BatteryCharging className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" strokeWidth={1.6} />
          )}
          <span className="text-xs font-medium text-white truncate">
            {title || t('energy.title')}
          </span>
        </div>
        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-md border whitespace-nowrap ${style.pill}`}>
          {statusLabel}
        </span>
      </div>

      {/* Draining load vs configured capacity */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
          <span>
            <span className="font-sans">{t('energy.draining')}:</span>{' '}
            <strong className="text-white font-medium">{budget.drainingHours}h</strong> / {cap}h
          </span>
          <span className="inline-flex items-center gap-1 text-emerald-400">
            <Zap className="w-3 h-3" strokeWidth={1.6} />
            +{budget.energizingHours}h
          </span>
        </div>

        <div className="h-1.5 rounded-full bg-slate-800/80 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
            style={{ width: `${Math.max(budget.drainingHours > 0 ? 6 : 0, drainPct)}%` }}
          />
        </div>

        {!compact && budget.energizingHours > 0 && (
          <div className="flex items-center gap-2 pt-0.5">
            <div className="h-1 flex-1 rounded-full bg-slate-800/60 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-400/80 transition-all duration-500"
                style={{ width: `${energizePct}%` }}
              />
            </div>
            <span className="text-[10px] text-slate-500">
              {t('energy.energizing')}
            </span>
          </div>
        )}
      </div>

      {budget.isOverloaded && (
        <p className="text-[11px] text-rose-300 leading-snug">
          {Array.isArray(budget.overloadedDays)
            ? t('energy.overloadedWeekHint')
            : t('energy.overloadedHint')}
        </p>
      )}
    </div>
  );
}

import React from 'react';
import { PanelRight, Plus, Timer } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useWorkspace } from '../../contexts/WorkspaceContext.jsx';

/**
 * Edge-to-edge 3-pane editorial shell:
 * [LeftRail] | [CenterCanvas (sticky 48px header + scrolling canvas)] | [RightInspector]
 * Plus a 2px top hairline progress bar when a Pomodoro session is active.
 */
export default function WorkspaceShell({
  leftRail,
  rightInspector,
  viewTitle,
  headerCenter = null,
  primaryAction = null,
  onOpenQuickCapture,
  onReopenFocus,
  children,
}) {
  const { t } = useLanguage();
  const { inspectorOpen, toggleInspector, activeFocus } = useWorkspace();

  const focusPct =
    activeFocus && activeFocus.totalSeconds > 0
      ? Math.max(0, Math.min(100, ((activeFocus.totalSeconds - activeFocus.secondsLeft) / activeFocus.totalSeconds) * 100))
      : 0;
  const focusMins = activeFocus ? String(Math.floor(activeFocus.secondsLeft / 60)).padStart(2, '0') : '';
  const focusSecs = activeFocus ? String(activeFocus.secondsLeft % 60).padStart(2, '0') : '';

  return (
    <div className="h-screen overflow-hidden flex flex-col lg:flex-row bg-slate-950 text-slate-100 relative">
      {/* Polite live region announces Pomodoro start/pause transitions without ticking every second */}
      <div className="sr-only" role="status" aria-live="polite">
        {activeFocus
          ? `${activeFocus.running ? t('workspace.focusRunning') : t('focusTimer.pause')}: ${activeFocus.title || t('focusTimer.title')}`
          : ''}
      </div>

      {/* 2px Top Hairline Pomodoro Progress Bar */}
      {activeFocus && (
        <button
          type="button"
          onClick={onReopenFocus}
          aria-label={t('workspace.focusRunning')}
          title={`${activeFocus.title || t('focusTimer.title')} · ${focusMins}:${focusSecs}`}
          className="fixed top-0 inset-x-0 h-[2px] z-[130] bg-slate-800/80 pointer-events-auto cursor-pointer"
        >
          <div
            className="h-full bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 transition-[width] duration-300"
            style={{ width: `${focusPct}%` }}
          />
        </button>
      )}

      {leftRail}

      {/* Center Fluid Canvas — zero outer card wrapper */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* Sticky 48px Minimalist Sub-Header */}
        <div className="h-12 px-4 sm:px-6 border-b border-slate-800 bg-slate-950 flex items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-[14px] font-semibold tracking-tight text-white truncate">
              {viewTitle}
            </h1>
            {headerCenter && (
              <div className="hidden xl:flex items-center gap-2 min-w-0">
                <span className="text-slate-700">/</span>
                {headerCenter}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {activeFocus && (
              <button
                type="button"
                onClick={onReopenFocus}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-sky-500/12 border border-sky-500/25 text-sky-300 text-[11px] font-mono tabular-nums transition"
              >
                <Timer className="w-3 h-3" strokeWidth={1.6} />
                <span>{focusMins}:{focusSecs}</span>
              </button>
            )}

            {primaryAction}

            <button
              type="button"
              onClick={onOpenQuickCapture}
              title={`${t('ia.quickCaptureTitle')} (Cmd/Ctrl + J)`}
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/12 border border-sky-400/25 hover:bg-sky-500/20 text-xs font-medium text-sky-300 transition"
            >
              <Plus className="w-3.5 h-3.5 text-sky-400" strokeWidth={1.85} />
              <span className="hidden xl:inline">{t('ia.quickCaptureShort')}</span>
              <span className="sr-only xl:hidden">{t('ia.quickCaptureTitle')}</span>
              <kbd aria-hidden="true" className="font-mono text-[10px] text-sky-300">⌘J</kbd>
            </button>

            <button
              type="button"
              onClick={toggleInspector}
              title={inspectorOpen ? t('workspace.hideInspector') : t('workspace.showInspector')}
              aria-label={inspectorOpen ? t('workspace.hideInspector') : t('workspace.showInspector')}
              className={`hidden lg:inline-flex p-1.5 rounded-md transition ${
                inspectorOpen
                  ? 'bg-slate-800/80 text-white'
                  : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <PanelRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Scrolling Center Workspace */}
        <main className="flex-1 overflow-y-auto pb-24 lg:pb-8">
          {children}
        </main>
      </div>

      {rightInspector}
    </div>
  );
}

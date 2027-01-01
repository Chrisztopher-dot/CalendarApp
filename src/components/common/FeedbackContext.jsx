import React, { createContext, useContext, useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { STORAGE_QUOTA_EVENT } from '../../services/idbStorage.js';

const FeedbackContext = createContext(null);

export function FeedbackProvider({ children }) {
  const { t } = useLanguage();
  const [confirmState, setConfirmState] = useState(null);
  const [toasts, setToasts] = useState([]);
  const resolverRef = useRef(null);
  const timerRefs = useRef([]);

  const closeConfirm = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setConfirmState(null);
    if (resolve) resolve(result);
  }, []);

  const confirm = useCallback((messageOrOptions) => {
    const options =
      typeof messageOrOptions === 'string'
        ? { message: messageOrOptions }
        : messageOrOptions || {};

    return new Promise((resolve) => {
      if (resolverRef.current) {
        resolverRef.current(false);
      }
      resolverRef.current = resolve;
      setConfirmState({
        message: options.message || '',
        title: options.title || null,
        confirmLabel: options.confirmLabel || null,
        cancelLabel: options.cancelLabel || null,
        variant: options.variant || 'danger'
      });
    });
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((message, type = 'success', duration = 3500, action = null) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type, action }]);
    const timer = window.setTimeout(() => {
      timerRefs.current = timerRefs.current.filter((tId) => tId !== timer);
      dismissToast(id);
    }, duration);
    timerRefs.current.push(timer);
    return id;
  }, [dismissToast]);

  useEffect(() => {
    const handleQuotaExceeded = () => {
      toast(t('media.quotaError'), 'error', 8000);
    };
    window.addEventListener(STORAGE_QUOTA_EVENT, handleQuotaExceeded);
    return () => window.removeEventListener(STORAGE_QUOTA_EVENT, handleQuotaExceeded);
  }, [toast, t]);

  useEffect(() => {
    return () => {
      timerRefs.current.forEach((id) => window.clearTimeout(id));
      if (resolverRef.current) {
        resolverRef.current(false);
      }
    };
  }, []);

  // Global Cmd/Ctrl + Z triggers the most recent active toast's undo action
  useEffect(() => {
    const handleUndoKey = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      if (e.key.toLowerCase() !== 'z') return;
      const tag = (e.target?.tagName || '').toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        e.target?.isContentEditable
      ) {
        return;
      }
      const undoable = [...toasts].reverse().find(
        (item) => typeof item.action?.onClick === 'function'
      );
      if (!undoable) return;
      e.preventDefault();
      undoable.action.onClick();
      dismissToast(undoable.id);
    };
    window.addEventListener('keydown', handleUndoKey);
    return () => window.removeEventListener('keydown', handleUndoKey);
  }, [toasts, dismissToast]);

  useEffect(() => {
    if (!confirmState) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeConfirm(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [confirmState, closeConfirm]);

  const confirmBtnClass =
    confirmState?.variant === 'primary'
      ? 'bg-sky-600 hover:bg-sky-500 text-white'
      : 'bg-rose-600 hover:bg-rose-500 text-white';

  const defaultConfirmLabel =
    confirmState?.variant === 'primary' ? t('calendar.save') : t('calendar.delete');

  const contextValue = useMemo(() => ({ confirm, toast }), [confirm, toast]);

  return (
    <FeedbackContext.Provider value={contextValue}>
      {children}

      {/* In-app Confirm Dialog */}
      {confirmState && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          onClick={() => closeConfirm(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="loom-glass w-full max-w-sm rounded-xl p-5 space-y-4"
          >
            <div className="flex items-start space-x-3">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  confirmState.variant === 'primary'
                    ? 'bg-cyan-950/70 border border-cyan-500/30 text-cyan-400'
                    : 'bg-rose-950/70 border border-rose-500/30 text-rose-400'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                {confirmState.title && (
                  <h3 className="text-sm font-bold text-white mb-1">{confirmState.title}</h3>
                )}
                <p className="text-xs text-slate-300 leading-relaxed">{confirmState.message}</p>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => closeConfirm(false)}
                className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition"
              >
                {confirmState.cancelLabel || t('calendar.cancel')}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => closeConfirm(true)}
                className={`px-4 py-2 text-xs font-medium rounded-lg transition ${confirmBtnClass}`}
              >
                {confirmState.confirmLabel || defaultConfirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-4 right-4 z-[110] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
          aria-live="polite"
        >
          {toasts.map((item) => {
            const isError = item.type === 'error';
            const isInfo = item.type === 'info';
            return (
              <div
                key={item.id}
                role={isError ? 'alert' : 'status'}
                className={`loom-glass pointer-events-auto flex items-center space-x-2.5 px-4 py-3 rounded-lg border text-xs font-medium ${
                  isError
                    ? 'bg-rose-950/90 border-rose-700/70 text-rose-200'
                    : isInfo
                    ? 'bg-slate-900/95 border-cyan-500/40 text-cyan-200'
                    : 'bg-emerald-950/90 border-emerald-700/70 text-emerald-200'
                }`}
              >
                {isError ? (
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-400" />
                ) : isInfo ? (
                  <Info className="w-4 h-4 flex-shrink-0 text-cyan-400" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-400" />
                )}
                <span className="flex-1">{item.message}</span>
                {item.action?.label && typeof item.action?.onClick === 'function' && (
                  <button
                    type="button"
                    onClick={() => {
                      item.action.onClick();
                      dismissToast(item.id);
                    }}
                    title="Cmd/Ctrl + Z"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/15 hover:bg-white/25 text-white font-semibold transition flex-shrink-0"
                  >
                    <span>{item.action.label}</span>
                    <kbd className="hidden sm:inline text-[9px] opacity-75 font-mono">⌘Z</kbd>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismissToast(item.id)}
                  aria-label={t('backup.close')}
                  className="p-0.5 opacity-70 hover:opacity-100 transition"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error('useFeedback must be used within a FeedbackProvider');
  }
  return ctx;
}

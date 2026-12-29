import { flushSync } from 'react-dom';

/**
 * Runs a state update inside the native View Transitions API when available
 * and reduced motion is not requested; falls back immediately otherwise.
 */
export function runWithViewTransition(updateFn) {
  if (typeof updateFn !== 'function') return;
  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (
    !reducedMotion &&
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function'
  ) {
    try {
      document.startViewTransition(() => {
        flushSync(() => {
          updateFn();
        });
      });
      return;
    } catch {
      // Fallback below
    }
  }
  updateFn();
}

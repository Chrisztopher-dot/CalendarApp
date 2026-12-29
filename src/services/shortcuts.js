/**
 * Pure, testable global shortcut & `G + <key>` chord handler for Loom.
 * Matches Linear / Things 3 navigation ergonomics while ignoring active form inputs.
 */

export const NAVIGATION_SHORTCUTS = {
  t: 'today',
  c: 'calendar',
  j: 'journal',
  i: 'insights',
  g: 'goals',
};

export const CHORD_TIMEOUT_MS = 900;

export function shouldIgnoreShortcutTarget(event) {
  if (!event) return true;
  if (event.metaKey || event.ctrlKey || event.altKey) return true;
  const target = event.target;
  const tag = String(target?.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (target?.isContentEditable) return true;
  return false;
}

/**
 * Create a stateful `G + <key>` chord dispatcher.
 * Returns `{ handleKeyDown(event, blocked), reset(), isPending() }`.
 * @param {object} [options]
 * @param {((tab: string) => void)} [options.onNavigate]
 * @param {(() => void)} [options.onOpenAssistant]
 * @param {(() => void)} [options.onQuickMood]
 * @param {number} [options.timeoutMs]
 * @param {(fn: () => void, ms: number) => any} [options.setTimer]
 * @param {(id: any) => void} [options.clearTimer]
 */
export function createChordHandler({
  onNavigate = undefined,
  onOpenAssistant = undefined,
  onQuickMood = undefined,
  timeoutMs = CHORD_TIMEOUT_MS,
  setTimer = (fn, ms) => window.setTimeout(fn, ms),
  clearTimer = (id) => window.clearTimeout(id),
} = {}) {
  let pending = false;
  /** @type {any} */
  let timerId = null;

  const reset = () => {
    pending = false;
    if (timerId !== null) {
      clearTimer(timerId);
      timerId = null;
    }
  };

  const handleKeyDown = (event, blocked = false) => {
    if (shouldIgnoreShortcutTarget(event) || blocked) {
      reset();
      return null;
    }

    const key = String(event.key || '').toLowerCase();

    if (pending) {
      reset();
      if (NAVIGATION_SHORTCUTS[key]) {
        event.preventDefault?.();
        const targetView = NAVIGATION_SHORTCUTS[key];
        onNavigate?.(targetView);
        return { action: 'navigate', target: targetView };
      }
      if (key === 'a') {
        event.preventDefault?.();
        onOpenAssistant?.();
        return { action: 'assistant' };
      }
      return null;
    }

    if (key === 'g') {
      pending = true;
      timerId = setTimer(() => {
        pending = false;
        timerId = null;
      }, timeoutMs);
      return { action: 'chord_armed' };
    }

    if (key === 'm') {
      event.preventDefault?.();
      onQuickMood?.();
      return { action: 'mood' };
    }

    return null;
  };

  return {
    handleKeyDown,
    reset,
    isPending: () => pending,
  };
}

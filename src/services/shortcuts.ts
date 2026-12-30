/**
 * Pure, testable global shortcut & `G + <key>` chord handler for Loom.
 * Matches Linear / Things 3 navigation ergonomics while ignoring active form inputs.
 */

export type NavigationTab = 'today' | 'calendar' | 'journal' | 'insights' | 'goals';

export const NAVIGATION_SHORTCUTS: Record<string, NavigationTab> = {
  t: 'today',
  c: 'calendar',
  j: 'journal',
  i: 'insights',
  g: 'goals',
};

export const CHORD_TIMEOUT_MS = 900;

export interface ShortcutEventLike {
  key?: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  preventDefault?: () => void;
  target?: {
    tagName?: string;
    isContentEditable?: boolean;
  } | EventTarget | null;
}

export type ChordDispatchResult =
  | { action: 'navigate'; target: NavigationTab }
  | { action: 'assistant' }
  | { action: 'chord_armed' }
  | { action: 'mood' }
  | null;

export interface ChordHandlerOptions {
  onNavigate?: (tab: NavigationTab) => void;
  onOpenAssistant?: () => void;
  onQuickMood?: () => void;
  timeoutMs?: number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (id: unknown) => void;
}

export interface ChordHandler {
  handleKeyDown: (event: ShortcutEventLike | null | undefined, blocked?: boolean) => ChordDispatchResult;
  reset: () => void;
  isPending: () => boolean;
}

export function shouldIgnoreShortcutTarget(event?: ShortcutEventLike | null): boolean {
  if (!event) return true;
  if (event.metaKey || event.ctrlKey || event.altKey) return true;
  const target = event.target as { tagName?: string; isContentEditable?: boolean } | null | undefined;
  const tag = String(target?.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (target?.isContentEditable) return true;
  return false;
}

/**
 * Create a stateful `G + <key>` chord dispatcher.
 * Returns `{ handleKeyDown(event, blocked), reset(), isPending() }`.
 */
export function createChordHandler({
  onNavigate = undefined,
  onOpenAssistant = undefined,
  onQuickMood = undefined,
  timeoutMs = CHORD_TIMEOUT_MS,
  setTimer = (fn, ms) => window.setTimeout(fn, ms),
  clearTimer = (id) => window.clearTimeout(id as number),
}: ChordHandlerOptions = {}): ChordHandler {
  let pending = false;
  let timerId: unknown = null;

  const reset = (): void => {
    pending = false;
    if (timerId !== null) {
      clearTimer(timerId);
      timerId = null;
    }
  };

  const handleKeyDown = (
    event: ShortcutEventLike | null | undefined,
    blocked = false
  ): ChordDispatchResult => {
    if (shouldIgnoreShortcutTarget(event) || blocked || !event) {
      reset();
      return null;
    }

    const key = String(event.key || '').toLowerCase();

    if (pending) {
      reset();
      const targetView = NAVIGATION_SHORTCUTS[key];
      if (targetView) {
        event.preventDefault?.();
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

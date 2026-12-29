import React, { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';

const RAIL_KEY = 'loom_rail_collapsed';
const INSPECTOR_OPEN_KEY = 'loom_inspector_open';
const INSPECTOR_WIDTH_KEY = 'loom_inspector_width';

const MIN_INSPECTOR_WIDTH = 280;
const MAX_INSPECTOR_WIDTH = 440;
const DEFAULT_INSPECTOR_WIDTH = 340;

export function clampInspectorWidth(width) {
  const n = Number(width);
  if (!Number.isFinite(n)) return DEFAULT_INSPECTOR_WIDTH;
  return Math.max(MIN_INSPECTOR_WIDTH, Math.min(MAX_INSPECTOR_WIDTH, Math.round(n)));
}

function readBool(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function readWidth() {
  try {
    const raw = localStorage.getItem(INSPECTOR_WIDTH_KEY);
    if (raw !== null) return clampInspectorWidth(raw);
  } catch {
    // ignore storage errors
  }
  return DEFAULT_INSPECTOR_WIDTH;
}

const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const [railCollapsed, setRailCollapsed] = useState(() => readBool(RAIL_KEY, false));
  const [inspectorOpen, setInspectorOpen] = useState(() => {
    const isDesktop = typeof window !== 'undefined' ? window.innerWidth >= 1024 : true;
    return isDesktop ? readBool(INSPECTOR_OPEN_KEY, true) : false;
  });
  const [inspectorWidth, setInspectorWidthState] = useState(readWidth);
  const [inspectorTab, setInspectorTab] = useState('context'); // 'context' | 'assistant'
  const [inspectorTarget, setInspectorTarget] = useState(null); // null | { kind: 'event', event } | { kind: 'day', dateStr }
  const [activeFocus, setActiveFocus] = useState(null); // null | { title, section, mode, secondsLeft, totalSeconds, running }

  useEffect(() => {
    try {
      localStorage.setItem(RAIL_KEY, String(railCollapsed));
    } catch {
      // ignore
    }
  }, [railCollapsed]);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
        localStorage.setItem(INSPECTOR_OPEN_KEY, String(inspectorOpen));
      }
    } catch {
      // ignore
    }
  }, [inspectorOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(INSPECTOR_WIDTH_KEY, String(inspectorWidth));
    } catch {
      // ignore
    }
  }, [inspectorWidth]);

  const setInspectorWidth = useCallback((w) => {
    setInspectorWidthState(clampInspectorWidth(w));
  }, []);

  const toggleRail = useCallback(() => setRailCollapsed((v) => !v), []);
  const toggleInspector = useCallback(() => setInspectorOpen((v) => !v), []);

  const openEventInspector = useCallback((event) => {
    if (!event) return;
    setInspectorTarget({ kind: 'event', event });
    setInspectorTab('context');
    setInspectorOpen(true);
  }, []);

  const openDayInspector = useCallback((dateStr) => {
    if (!dateStr) return;
    setInspectorTarget({ kind: 'day', dateStr });
    setInspectorTab('context');
    setInspectorOpen(true);
  }, []);

  const openAssistantInspector = useCallback(() => {
    setInspectorTab('assistant');
    setInspectorOpen(true);
  }, []);

  const clearInspectorTarget = useCallback(() => {
    setInspectorTarget(null);
  }, []);

  const value = useMemo(
    () => ({
      railCollapsed,
      setRailCollapsed,
      toggleRail,
      inspectorOpen,
      setInspectorOpen,
      toggleInspector,
      inspectorWidth,
      setInspectorWidth,
      inspectorTab,
      setInspectorTab,
      inspectorTarget,
      setInspectorTarget,
      openEventInspector,
      openDayInspector,
      openAssistantInspector,
      clearInspectorTarget,
      activeFocus,
      setActiveFocus,
      MIN_INSPECTOR_WIDTH,
      MAX_INSPECTOR_WIDTH,
    }),
    [
      railCollapsed,
      toggleRail,
      inspectorOpen,
      toggleInspector,
      inspectorWidth,
      setInspectorWidth,
      inspectorTab,
      inspectorTarget,
      openEventInspector,
      openDayInspector,
      openAssistantInspector,
      clearInspectorTarget,
      activeFocus,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within a WorkspaceProvider');
  return ctx;
}

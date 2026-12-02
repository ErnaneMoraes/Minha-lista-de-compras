import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/**
 * Deterministic LIFO Web History Manager (`pushState` + `popstate`)
 * - Preserves GitHub Pages base paths (never mutates pathname/search/hash).
 * - Prevents duplicate history entries via `isHandlingPopState` guard.
 * - Balances history cleanly when overlays/screens close via UI buttons (`X` / `←`).
 * - Complete no-op on Android/iOS (preserving native BackHandler).
 */

const isWebBrowser =
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  typeof window.history !== 'undefined';

let initialized = false;
let nextEntryId = 1;
let isHandlingPopState = false;
let suppressNextPopStateCount = 0;

// LIFO stack of active entries: { id: number, onBack: () => void }
const backStack = [];

function ensureInitialized() {
  if (!isWebBrowser || initialized) return;
  initialized = true;

  try {
    if (!window.history.state || !window.history.state.mlcApp) {
      window.history.replaceState({ mlcApp: true, depth: 0, entryId: 0 }, '');
    }
  } catch {
    // Ignore history API errors in restricted contexts
  }

  window.addEventListener('popstate', () => {
    if (suppressNextPopStateCount > 0) {
      suppressNextPopStateCount -= 1;
      return;
    }

    if (backStack.length === 0) {
      return;
    }

    const topEntry = backStack.pop();
    if (!topEntry || typeof topEntry.onBack !== 'function') {
      return;
    }

    isHandlingPopState = true;
    try {
      topEntry.onBack();
    } catch {
      // Ignore handler errors
    } finally {
      // Release guard on next microtask so React state flushes cleanly
      Promise.resolve().then(() => {
        isHandlingPopState = false;
      });
    }
  });
}

export function initWebHistoryRoot() {
  ensureInitialized();
}

export function pushWebBackEntry(onBack) {
  if (!isWebBrowser) return () => {};
  ensureInitialized();

  const entryId = nextEntryId++;
  const entry = { id: entryId, onBack };
  backStack.push(entry);

  if (!isHandlingPopState) {
    try {
      window.history.pushState(
        { mlcApp: true, depth: backStack.length, entryId },
        ''
      );
    } catch {
      // Ignore history API errors
    }
  }

  let cleanedUp = false;
  return () => {
    if (cleanedUp) return;
    cleanedUp = true;

    const idx = backStack.findIndex((item) => item.id === entryId);
    if (idx !== -1) {
      backStack.splice(idx, 1);
      // Closed via UI button (not popstate): pop matching history entry to keep stack balanced
      if (!isHandlingPopState) {
        try {
          if (
            window.history.state &&
            window.history.state.mlcApp &&
            window.history.state.entryId === entryId
          ) {
            suppressNextPopStateCount += 1;
            window.history.back();
          }
        } catch {
          // Ignore history API errors
        }
      }
    }
  };
}

/**
 * React hook for modals, overlays, multi-select modes, and detail/tab states on Web.
 * Always call unconditionally at top level of a component.
 */
export function useWebBackHandler(isActive, onBack) {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!isWebBrowser || !isActive) return undefined;
    const removeEntry = pushWebBackEntry(() => {
      onBackRef.current?.();
    });
    return removeEntry;
  }, [isActive]);
}

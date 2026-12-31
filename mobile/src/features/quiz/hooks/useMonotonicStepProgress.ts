import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Tracks unique completed initial step keys in a `Set<string>` so retries or
 * back-navigation can never double-count steps, and provides a synchronous
 * single-frame double-tap guard for step advancement.
 * Always resets inside `useEffect` on `sessionKey` change (never during render).
 */
export function useMonotonicStepProgress(sessionKey: string) {
  const trackedSessionKeyRef = useRef(sessionKey);
  const resolvedKeysRef = useRef<Set<string>>(new Set());
  const lastAdvancedKeyRef = useRef<string | null>(null);
  const [state, setState] = useState<{ sessionKey: string; count: number }>({
    sessionKey,
    count: 0,
  });

  useEffect(() => {
    trackedSessionKeyRef.current = sessionKey;
    resolvedKeysRef.current = new Set();
    lastAdvancedKeyRef.current = null;
  }, [sessionKey]);

  const resolvedCount = state.sessionKey === sessionKey ? state.count : 0;

  /** True the first time a step is resolved. */
  const markStepResolved = useCallback(
    (stepKey: string): boolean => {
      if (!stepKey) return false;
      if (trackedSessionKeyRef.current !== sessionKey) {
        trackedSessionKeyRef.current = sessionKey;
        resolvedKeysRef.current = new Set();
        lastAdvancedKeyRef.current = null;
      }
      if (resolvedKeysRef.current.has(stepKey)) return false;
      resolvedKeysRef.current.add(stepKey);
      setState({ sessionKey, count: resolvedKeysRef.current.size });
      return true;
    },
    [sessionKey]
  );

  const canAdvanceFromStep = useCallback(
    (stepKey: string): boolean => {
      if (!stepKey) return true;
      if (trackedSessionKeyRef.current !== sessionKey) {
        trackedSessionKeyRef.current = sessionKey;
        resolvedKeysRef.current = new Set();
        lastAdvancedKeyRef.current = null;
      }
      if (lastAdvancedKeyRef.current === stepKey) return false;
      lastAdvancedKeyRef.current = stepKey;
      return true;
    },
    [sessionKey]
  );

  const clearAdvanceGuard = useCallback(() => {
    lastAdvancedKeyRef.current = null;
  }, []);

  const resetProgress = useCallback(() => {
    trackedSessionKeyRef.current = sessionKey;
    resolvedKeysRef.current = new Set();
    lastAdvancedKeyRef.current = null;
    setState({ sessionKey, count: 0 });
  }, [sessionKey]);

  return {
    resolvedCount,
    markStepResolved,
    canAdvanceFromStep,
    clearAdvanceGuard,
    resetProgress,
  };
}

import { useCallback, useEffect, useRef } from "react";
import { useFocusEffect } from "expo-router";

/** Frees the lock when a handler opened nothing, so a screen never stays stuck. */
const SAFETY_RELEASE_MS = 1000;

/**
 * Guards navigation against a fast double tap: only the first call runs until the screen is in
 * front again. All handlers of one screen share one instance.
 */
export function useOpenOnce(): (open: () => void) => void {
  const isLockedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const stopTimer = useCallback(() => clearTimeout(timerRef.current), []);
  const release = useCallback(() => {
    stopTimer();
    isLockedRef.current = false;
  }, [stopTimer]);

  // On blur only the timer stops: the lock stays until the screen is back.
  useFocusEffect(
    useCallback(() => {
      release();
      return stopTimer;
    }, [release, stopTimer])
  );
  useEffect(() => stopTimer, [stopTimer]);

  return useCallback(
    (open: () => void) => {
      if (isLockedRef.current) return;
      isLockedRef.current = true;
      timerRef.current = setTimeout(release, SAFETY_RELEASE_MS);
      try {
        open();
      } catch (err) {
        release();
        throw err;
      }
    },
    [release]
  );
}

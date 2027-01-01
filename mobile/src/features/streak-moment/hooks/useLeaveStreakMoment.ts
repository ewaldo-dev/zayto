import { useCallback, useEffect, useRef } from "react";
import { usePathname } from "expo-router";
import { closeStreakMoment } from "../engine/streakMomentEngine";
import type { StreakMoment } from "../model/streakMomentModel";

/** The last tap of the exercise can be a double tap, which may not close an unseen screen. */
const EARLY_TAP_MS = 300;

/**
 * Closes the streak screen for the button and Android back. It also closes by itself when a tapped
 * reminder or link opens another route. The screen calls `onShown` once the learner can see it.
 */
export function useLeaveStreakMoment(moment: StreakMoment | null) {
  const pathname = usePathname();
  const openedAtRef = useRef<string | null>(null);
  const shownAtMsRef = useRef<number | null>(null);

  useEffect(() => {
    if (!moment) {
      openedAtRef.current = null;
      shownAtMsRef.current = null;
    } else if (openedAtRef.current === null) openedAtRef.current = pathname;
    else if (openedAtRef.current !== pathname) closeStreakMoment();
  }, [moment, pathname]);

  const onShown = useCallback(() => {
    shownAtMsRef.current = performance.now();
  }, []);
  const leave = () => {
    const shownAtMs = shownAtMsRef.current;
    if (shownAtMs !== null && performance.now() - shownAtMs >= EARLY_TAP_MS) closeStreakMoment();
  };
  return { onShown, leave };
}

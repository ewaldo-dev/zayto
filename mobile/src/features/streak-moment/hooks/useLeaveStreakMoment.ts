import { useEffect, useRef } from "react";
import { usePathname } from "expo-router";
import { closeStreakMoment } from "../engine/streakMomentEngine";
import type { StreakMoment } from "../model/streakMomentModel";

/** The last tap of the exercise can be a double tap, which may not close an unseen screen. */
const EARLY_TAP_MS = 300;

/**
 * Closes the streak screen for the button and Android back. It also closes by itself when a tapped
 * reminder or link opens another route.
 */
export function useLeaveStreakMoment(moment: StreakMoment | null): () => void {
  const pathname = usePathname();
  const openedRef = useRef<{ atMs: number; pathname: string } | null>(null);

  useEffect(() => {
    if (!moment) openedRef.current = null;
    else if (!openedRef.current) openedRef.current = { atMs: performance.now(), pathname };
    else if (openedRef.current.pathname !== pathname) closeStreakMoment();
  }, [moment, pathname]);

  return () => {
    const opened = openedRef.current;
    if (opened && performance.now() - opened.atMs >= EARLY_TAP_MS) closeStreakMoment();
  };
}

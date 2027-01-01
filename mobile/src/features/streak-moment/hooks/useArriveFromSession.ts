import { useEffect, useRef } from "react";
import { usePathname } from "expo-router";
import { useAppStore } from "../../../store/useAppStore";
import { arriveFromSession, cancelLeavingSession } from "../engine/streakMomentEngine";

/** Lets the exercise slide away first, so nothing opens over it. */
const SCREEN_TRANSITION_MS = 350;

/**
 * Opens what a session left halfway still has to show, once its route is gone. Opening yet another
 * route meanwhile, such as the next lesson, cancels it.
 */
export function useArriveFromSession(): void {
  const pathname = usePathname();
  const isLeaving = useAppStore((s) => s.isLeavingSession);
  const exercisePathRef = useRef(pathname);
  const arrivedPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isLeaving) {
      exercisePathRef.current = pathname;
      arrivedPathRef.current = null;
      return undefined;
    }
    if (pathname === exercisePathRef.current) return undefined;
    if (arrivedPathRef.current !== null && arrivedPathRef.current !== pathname) {
      cancelLeavingSession();
      return undefined;
    }
    arrivedPathRef.current = pathname;
    const timer = setTimeout(arriveFromSession, SCREEN_TRANSITION_MS);
    return () => clearTimeout(timer);
  }, [isLeaving, pathname]);
}

import { useCallback, useEffect, useRef } from "react";
import { leaveSession, type SessionSoFar } from "../engine/sessionFeedback";

/**
 * Exit of a practice screen. Halfway (`sessionSoFar` is set) it goes through `leaveSession`, once;
 * without progress it only navigates.
 */
export function useLeaveSession(
  sessionSoFar: SessionSoFar | null,
  navigate: () => void
): () => void {
  const latestRef = useRef({ sessionSoFar, navigate });
  useEffect(() => {
    latestRef.current = { sessionSoFar, navigate };
  });
  const isLeavingRef = useRef(false);

  return useCallback(() => {
    const latest = latestRef.current;
    if (isLeavingRef.current) return;
    if (!latest.sessionSoFar) {
      latest.navigate();
      return;
    }
    isLeavingRef.current = true;
    void leaveSession(latest.sessionSoFar, latest.navigate);
  }, []);
}

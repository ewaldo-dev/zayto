import { triggerImpactHaptic, triggerNotificationHaptic } from "../core/utils/hapticsUtils";
import { useAppStore } from "../store/useAppStore";
import { suraytAudio } from "./audio";
import { playCue } from "./feedbackSounds";

/**
 * The one signal of a result. A waiting level-up brings its own sound and haptics, so practice
 * calls `endSession` instead; only a failed exam keeps the level-up for later. A streak screen that
 * still waited goes, as it belongs to the session before.
 */
export function signalSessionEnd(passed: boolean): void {
  suraytAudio.stop();
  useAppStore.getState().setStreakMoment({ armed: false, earned: false });
  if (!passed) {
    triggerImpactHaptic("light");
    return;
  }
  useAppStore.getState().markSessionPassed();
  if (useAppStore.getState().pendingLevelUp) return;
  triggerNotificationHaptic("success");
  playCue("complete");
}

/**
 * Ends a session after its result was recorded. Celebrates only an earned one. Practice lets the
 * streak screen follow its result; after a level-up only on the very first day.
 */
export function endSession(earned: boolean, kind: "practice" | "exam" = "practice"): void {
  signalSessionEnd(earned);
  const hasLevelUp = Boolean(useAppStore.getState().pendingLevelUp);
  if (kind === "practice") {
    const levelUp = hasLevelUp ? { hadLevelUp: true } : {};
    useAppStore.getState().setStreakMoment({ armed: true, earned, ...levelUp });
  }
  // The last step leaves its sound to the end, so a session that is not earned needs one too.
  if (!earned && !hasLevelUp) playCue("completion-1");
  useAppStore.getState().triggerPendingLevelUp();
}

import { triggerImpactHaptic, triggerNotificationHaptic } from "../core/utils/hapticsUtils";
import { useAppStore } from "../store/useAppStore";
import { suraytAudio } from "./audio";
import { playCue } from "./feedbackSounds";

/**
 * The one signal of a result. A waiting level-up brings its own sound and haptics, so practice
 * calls `endSession` instead; only a failed exam keeps the level-up for later.
 */
export function signalSessionEnd(passed: boolean): void {
  suraytAudio.stop();
  if (!passed) {
    triggerImpactHaptic("light");
    return;
  }
  useAppStore.getState().markSessionPassed();
  if (useAppStore.getState().pendingLevelUp) return;
  triggerNotificationHaptic("success");
  playCue("complete");
}

/** Ends a session after its result was recorded. Celebrates only an earned one. */
export function endSession(earned: boolean): void {
  signalSessionEnd(earned);
  useAppStore.getState().triggerPendingLevelUp();
}

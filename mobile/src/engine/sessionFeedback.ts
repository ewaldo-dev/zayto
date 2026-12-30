import { triggerImpactHaptic, triggerNotificationHaptic } from "../core/utils/hapticsUtils";
import { useAppStore } from "../store/useAppStore";
import { suraytAudio } from "./audio";
import { playCue } from "./feedbackSounds";

/**
 * Closes a session with one signal. Call it after recording the result and before
 * `triggerPendingLevelUp`: a level-up brings its own sound and haptics.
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

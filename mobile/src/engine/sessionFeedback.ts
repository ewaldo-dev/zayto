import { isEarnedResult } from "../core/progress/earnedResult";
import { triggerImpactHaptic, triggerNotificationHaptic } from "../core/utils/hapticsUtils";
import {
  cancelLeavingSession,
  openStreakMoment,
} from "../features/streak-moment/engine/streakMomentEngine";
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
  cancelLeavingSession();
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
 * Ends a session after its result was recorded. Celebrates only an earned one. Over the result
 * comes a level-up first, and then the streak screen after the first practice of the day.
 */
export function endSession(earned: boolean, kind: "practice" | "exam" = "practice"): void {
  signalSessionEnd(earned);
  const store = useAppStore.getState();
  // The last step leaves its sound to the end, so a session that is not earned needs one too.
  if (!earned && !store.pendingLevelUp) playCue("completion-1");
  store.triggerPendingLevelUp();
  if (kind === "exam") return;
  store.setStreakMoment({ armed: true, earned });
  openStreakMoment();
}

/** What was practised before the learner left. Skipped and silent checks do not count. */
export interface SessionSoFar {
  firstTryCorrect: number;
  firstTryTotal: number;
  spokenCount: number;
  /** Also true for a retry. */
  hasRightAnswer: boolean;
  /** Resolves once the last answer is stored. */
  waitForAnswers?: () => Promise<void>;
}

/**
 * Leaves a practice session halfway: no result, sound, or bonus, and no finished round. After the
 * exercise is gone, `useArriveFromSession` opens a level-up, and the streak screen if something
 * went right or was spoken. The tabs then open at most one offer. The pass mark needs a passed
 * session, so a half one never arms it.
 */
export async function leaveSession(
  { firstTryCorrect, firstTryTotal, spokenCount, hasRightAnswer, waitForAnswers }: SessionSoFar,
  navigate: () => void
): Promise<void> {
  suraytAudio.stop();
  await waitForAnswers?.();
  const store = useAppStore.getState();
  if (firstTryTotal > 0 || spokenCount > 0) {
    store.setStreakMoment({
      // Only wrong answers show nothing, also when something earlier today counted.
      armed: hasRightAnswer || spokenCount > 0,
      earned: isEarnedResult(firstTryCorrect, firstTryTotal),
    });
    store.setIsLeavingSession(true);
    if (hasRightAnswer && store.practicedToday) {
      store.setReminderOfferArmed(true);
      store.setSaveOfferArmed(true);
    }
  }
  navigate();
}

import { useCallback, useRef } from "react";
import { triggerImpactHaptic, triggerNotificationHaptic } from "../core/utils/hapticsUtils";
import { resolveCorrectCue } from "../engine/feedbackCueModel";
import { playCue } from "../engine/feedbackSounds";

interface AnsweredOptions {
  /** False when another control, such as the writing check, already gave the haptic. */
  haptic?: boolean;
}

/** Gives one haptic and one cue per practice answer. Exams must not use it. */
export function useAnswerFeedback() {
  const correctInARowRef = useRef(0);

  const answered = useCallback((isCorrect: boolean, { haptic = true }: AnsweredOptions = {}) => {
    correctInARowRef.current = isCorrect ? correctInARowRef.current + 1 : 0;
    if (haptic) {
      if (isCorrect) {
        triggerNotificationHaptic("success");
      } else {
        triggerImpactHaptic("light");
      }
    }
    playCue(isCorrect ? resolveCorrectCue(correctInARowRef.current) : "wrong");
  }, []);

  const reset = useCallback(() => {
    correctInARowRef.current = 0;
  }, []);

  return { answered, reset };
}

import { useCallback, useRef, useState } from "react";
import { triggerImpactHaptic, triggerNotificationHaptic } from "../core/utils/hapticsUtils";
import { suraytAudio } from "../engine/audio";
import { FeedbackCue, resolveCompletionCue, resolveCorrectCue } from "../engine/feedbackCueModel";
import { playCue } from "../engine/feedbackSounds";
import { useAppStore } from "../store/useAppStore";

export interface AnsweredOptions {
  /** False when another control, such as the writing check, already gave the haptic. */
  haptic?: boolean;
  /** False when the result already sounded, or when the session ends on the same tap. */
  sound?: boolean;
}

/** The learner acted, so speech that still plays makes way. Without cues it plays on. */
function playStepCue(cue: FeedbackCue): void {
  const { soundEffects, reviewSilentMode } = useAppStore.getState();
  if (soundEffects && !reviewSilentMode) suraytAudio.stop();
  playCue(cue);
}

/** Gives the haptic and the cue of a practice step. Exams must not use it. */
export function useAnswerFeedback() {
  const correctInARowRef = useRef(0);
  const completedStepsRef = useRef(0);
  const [hasRightAnswer, setHasRightAnswer] = useState(false);

  /** For a silent check or a failed drawing: part of the run of answers, but no answer itself. */
  const checked = useCallback(
    (isCorrect: boolean, { haptic = true, sound = true }: AnsweredOptions = {}) => {
      correctInARowRef.current = isCorrect ? correctInARowRef.current + 1 : 0;
      if (haptic) {
        if (isCorrect) {
          triggerNotificationHaptic("success");
        } else {
          triggerImpactHaptic("light");
        }
      }
      if (sound) playStepCue(isCorrect ? resolveCorrectCue(correctInARowRef.current) : "wrong");
    },
    []
  );

  const answered = useCallback(
    (isCorrect: boolean, options?: AnsweredOptions) => {
      if (isCorrect) setHasRightAnswer(true);
      checked(isCorrect, options);
    },
    [checked]
  );

  /** For a step that the app did not judge. The button that finishes it owns the haptic. */
  const completed = useCallback(() => {
    completedStepsRef.current += 1;
    playStepCue(resolveCompletionCue(completedStepsRef.current));
  }, []);

  const reset = useCallback(() => {
    correctInARowRef.current = 0;
    completedStepsRef.current = 0;
    setHasRightAnswer(false);
  }, []);

  return { answered, checked, completed, reset, hasRightAnswer };
}

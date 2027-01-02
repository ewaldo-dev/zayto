import { wordRepository } from "../../../core/db/repositories";
import { type CourseStep, describeCourseStep } from "../../../engine/courseStepRoute";
import {
  getSertoAccess,
  readLearningProgress,
  readSertoAccess,
} from "../../../engine/learningProgressReader";
import type { SertoAccess } from "../../../engine/scriptReadiness";
import { useAppStore } from "../../../store/useAppStore";
import type { ScriptRoundDefinition } from "../engine/scriptRounds";
import { describeKnownSigns, type KnownSignsNl } from "../engine/scriptRoundTexts";
import { findOpenedWords, type OpenedWords } from "./openedWordsModel";

/** What a stored letter round gave the learner, and where the course goes on. */
export interface ScriptRoundOutcome {
  opened: OpenedWords;
  known: KnownSignsNl;
  next: CourseStep | null;
  /** True when the next step is a round of words. */
  isNextWords: boolean;
}

/** Call before the round is stored: afterwards its letters already count as known. */
export function readAccessBeforeRound(): SertoAccess | null {
  try {
    return readSertoAccess();
  } catch (err) {
    console.warn("Failed to read which words were open:", err);
    return null;
  }
}

/** Reads the progress after the round is stored, so the button leads to the real next step. */
export function readScriptRoundOutcome(
  round: ScriptRoundDefinition,
  before: SertoAccess | null
): ScriptRoundOutcome | undefined {
  try {
    const progress = readLearningProgress();
    const { learningGoal } = useAppStore.getState();
    const { isOpen } = getSertoAccess(learningGoal, progress.scriptPhase);
    const action = progress.primaryAction;
    return {
      opened: findOpenedWords(wordRepository.getPractisedWords(), before?.isOpen ?? isOpen, isOpen),
      known: describeKnownSigns(round, progress.scriptPhase),
      next: action && describeCourseStep(action),
      isNextWords: action?.kind === "lesson",
    };
  } catch (err) {
    console.warn("Failed to read what the letter round opened:", err);
    return undefined;
  }
}

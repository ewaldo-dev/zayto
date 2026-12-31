import {
  examLevelOfferRepository,
  examRepository,
  scriptSpeakingRepository,
  studyContentRepository,
} from "../../../core/db/repositories";
import { isEarnedResult } from "../../../core/progress/earnedResult";
import { readScriptPhaseSummary } from "../../../engine/learningProgressReader";
import { recordLessonCompletion } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import {
  getNextScriptLesson,
  SCRIPT_PASS_THRESHOLD_PCT,
  ScriptLessonDeck,
} from "../engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../engine/scriptExamEngine";
import type { SpeakStepResult } from "../components/ScriptSpeakStage";
import type { ScriptLessonSummaryMeta } from "../hooks/useScriptLessonController";

export interface CompleteScriptLessonParams {
  deck: ScriptLessonDeck;
  finalCorrect: number;
  finalSpeakBonusXp: number;
  finalSpokenCount: number;
  isSpeakingCatchUpMode: boolean;
  isRemediationMode: boolean;
  isWeakMode: boolean;
  examKey?: string;
  allScriptItemIds: string[];
  pendingSpeakPersist: Promise<unknown>;
}

/** Undefined when the read fails, so the round still ends with a summary. */
function readSpokenCoverage(itemIds: string[]): ScriptLessonSummaryMeta["spokenCoverage"] {
  try {
    const { spokenCount, totalCount } = scriptSpeakingRepository.getSpeakingSummary(itemIds);
    return { spoken: spokenCount, total: totalCount };
  } catch (err) {
    console.warn("Failed to read speaking coverage:", err);
    return undefined;
  }
}

/** Stored, so the choice of the pass mark still comes when the app closes on the result screen. */
function isExamLevelOfferWaiting(isFirstPassedLesson: boolean): boolean {
  try {
    if (isFirstPassedLesson) examLevelOfferRepository.markWaiting();
    return examLevelOfferRepository.isWaiting();
  } catch (err) {
    console.warn("Failed to store the waiting exam level offer:", err);
    return isFirstPassedLesson;
  }
}

/**
 * Computes final script lesson summary metrics and persists completion state,
 * remediation clearance, and remaining XP after any in-flight speaking writes.
 */
export async function completeScriptLessonSession({
  deck,
  finalCorrect,
  finalSpeakBonusXp,
  finalSpokenCount,
  isSpeakingCatchUpMode,
  isRemediationMode,
  isWeakMode,
  examKey,
  allScriptItemIds,
  pendingSpeakPersist,
}: CompleteScriptLessonParams): Promise<ScriptLessonSummaryMeta> {
  const persistAfterPendingSpeak = async (remainingXp: number, label: string, success = true) => {
    try {
      await pendingSpeakPersist;
      await recordLessonCompletion(remainingXp, success);
    } catch (err) {
      console.warn(label, err);
    }
  };

  if (isSpeakingCatchUpMode) {
    const earnedXp = finalSpeakBonusXp > 0 ? Math.max(5, finalSpeakBonusXp) : 0;
    const remainingXp = Math.max(0, earnedXp - finalSpeakBonusXp);
    if (earnedXp > 0) {
      await persistAfterPendingSpeak(remainingXp, "Failed to record speaking catch-up XP:");
    }
    return {
      accuracyPct: 100,
      passed: true,
      isEarned: finalSpokenCount > 0,
      earnedXp,
      spokenCoverage: readSpokenCoverage(allScriptItemIds),
    };
  }

  const totalBase = Math.max(1, deck.totalQuizQuestions);
  const accuracyPct = Math.round((finalCorrect / totalBase) * 100);
  const lessonXp = finalCorrect * 3 + (accuracyPct >= SCRIPT_PASS_THRESHOLD_PCT ? 10 : 0);
  let passed = isRemediationMode || isWeakMode ? true : accuracyPct >= SCRIPT_PASS_THRESHOLD_PCT;
  let scriptProgress: ScriptLessonSummaryMeta["scriptProgress"];
  let hasExamLevelOffer = false;

  try {
    if (isRemediationMode) {
      examRepository.clearRemediation(examKey || SCRIPT_PHASE_EXAM_KEY);
    } else if (!isWeakMode) {
      const res = studyContentRepository.recordScriptLessonCompletion(
        deck.lesson.id,
        accuracyPct,
        SCRIPT_PASS_THRESHOLD_PCT
      );
      passed = res.passed;
      const phaseSummary = readScriptPhaseSummary();
      const isFirstPassedLesson =
        res.isFirstPass && phaseSummary.completedCount === 1 && !phaseSummary.isPhaseFullyPassed;
      hasExamLevelOffer = passed && isExamLevelOfferWaiting(isFirstPassedLesson);
      scriptProgress = {
        completedLessons: phaseSummary.completedCount,
        totalLessons: phaseSummary.totalCount,
        // A failed early exam ticks off single lessons, so the next one in the list may be done.
        nextLesson: phaseSummary.isPhaseFullyPassed
          ? getNextScriptLesson(deck.lesson.id)
          : phaseSummary.activeLesson,
        isPartTwoOpen: phaseSummary.isPhaseFullyPassed,
      };
    }
  } catch (err) {
    console.warn("Failed to record script lesson completion state:", err);
  }

  await persistAfterPendingSpeak(lessonXp, "Failed to record script lesson XP:", passed);
  // After the line above, which drops an exam level that still waited.
  if (hasExamLevelOffer) useAppStore.getState().setExamLevelOfferArmed(true);
  return {
    accuracyPct,
    passed,
    isEarned: passed && isEarnedResult(accuracyPct, 100),
    earnedXp: lessonXp + finalSpeakBonusXp,
    scriptProgress,
  };
}

/** Stores the outcome of one speaking step and returns what it adds to this run. */
export function recordScriptSpeakOutcome({ itemId, outcome }: SpeakStepResult): {
  xpDelta: number;
  spokenDelta: number;
} {
  try {
    if (outcome === "deferred") {
      scriptSpeakingRepository.markDeferred(itemId);
      return { xpDelta: 0, spokenDelta: 0 };
    }
    scriptSpeakingRepository.recordSpeakingOutcome(itemId, outcome);
    return { xpDelta: outcome === "confident" ? 5 : 3, spokenDelta: 1 };
  } catch (err) {
    console.warn("Failed to record speaking state:", err);
    return { xpDelta: 0, spokenDelta: outcome === "deferred" ? 0 : 1 };
  }
}

import { type ExamLevel, getRequiredCorrect } from "../../../core/config/examLevelOptions";
import {
  examLevelOfferRepository,
  examRepository,
  scriptSpeakingRepository,
  studyContentRepository,
} from "../../../core/db/repositories";
import { isEarnedResult } from "../../../core/progress/earnedResult";
import { getLearningPath } from "../../../engine/learningPathMeta";
import { readScriptPhaseSummary } from "../../../engine/learningProgressReader";
import { recordLessonCompletion } from "../../../engine/tracker";
import type { TrackerTx } from "../../../core/db/repositories/TrackerRepository";
import { useAppStore } from "../../../store/useAppStore";
import {
  getNextScriptLesson,
  ScriptLessonDeck,
  ScriptLessonDefinition,
} from "../engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../engine/scriptExamEngine";
import { getScriptRoundsOfLesson } from "../engine/scriptRounds";
import {
  readAccessBeforeRound,
  readScriptRoundOutcome,
  type ScriptRoundOutcome,
} from "./scriptRoundOutcome";
import type { SpeakStepResult } from "../components/ScriptSpeakStage";

export interface ScriptLessonSummaryMeta {
  accuracyPct: number;
  /** About this run, also when the lesson was passed before. */
  passed: boolean;
  /** False when nothing of this result is stored; the learner can then save again. */
  isSaved: boolean;
  wasAlreadyPassed: boolean;
  /** Decides both the sound and the figure on the summary (ADR-026). */
  isEarned: boolean;
  earnedXp: number;
  /** What this run needed on the chosen pass mark; absent for a speaking catch-up. */
  requirement?: { level: ExamLevel; correct: number; total: number };
  scriptProgress?: {
    completedLessons: number;
    totalLessons: number;
    /** Null after the last lesson. Fasetoets 1 comes next, unless it is already passed. */
    nextLesson: ScriptLessonDefinition | null;
    isScriptExamPassed: boolean;
  };
  spokenCoverage?: {
    spoken: number;
    total: number;
  };
  /** Only after one letter round beside the conversations. */
  roundOutcome?: ScriptRoundOutcome;
}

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
function markExamLevelOfferWaiting(): void {
  try {
    examLevelOfferRepository.markWaiting();
  } catch (err) {
    console.warn("Failed to store the waiting exam level offer:", err);
  }
}

interface ScriptRecord {
  passed: boolean;
  isFirstPass: boolean;
  /** True when this run completed the whole lesson for the first time. */
  isFirstLessonPass: boolean;
}

/** The last open round also completes its lesson, in the same transaction. */
function recordScriptResult(
  { lesson, round }: ScriptLessonDeck,
  accuracyPct: number,
  isPassingRun: boolean,
  tx: TrackerTx
): ScriptRecord {
  if (!round) {
    const record = studyContentRepository.recordScriptLessonCompletion(
      lesson.id,
      accuracyPct,
      isPassingRun,
      tx
    );
    return { ...record, isFirstLessonPass: record.isFirstPass };
  }
  const lessonDone = () =>
    studyContentRepository.getScriptLessonProgress(tx)[lesson.id]?.status === "completed";
  const wasLessonDone = lessonDone();
  const record = studyContentRepository.recordScriptRoundCompletion(
    round.key,
    accuracyPct,
    isPassingRun,
    tx
  );
  const progress = studyContentRepository.getScriptRoundProgress(tx);
  const rounds = getScriptRoundsOfLesson(lesson.id).map(({ key }) => progress[key]);
  const completesLesson = !wasLessonDone && rounds.every((r) => r?.status === "completed");
  if (completesLesson) {
    const average = rounds.reduce((sum, r) => sum + r.bestScore, 0) / rounds.length;
    studyContentRepository.recordScriptLessonCompletion(lesson.id, average, true, tx);
  }
  return {
    passed: record.passed || wasLessonDone,
    isFirstPass: record.isFirstPass && !wasLessonDone,
    isFirstLessonPass: completesLesson,
  };
}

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
  const awaitPendingSpeak = async () => {
    try {
      await pendingSpeakPersist;
    } catch (err) {
      console.warn("Failed to record speaking state:", err);
    }
  };

  if (isSpeakingCatchUpMode) {
    const earnedXp = finalSpeakBonusXp > 0 ? Math.max(5, finalSpeakBonusXp) : 0;
    const remainingXp = Math.max(0, earnedXp - finalSpeakBonusXp);
    if (earnedXp > 0) {
      await awaitPendingSpeak();
      try {
        await recordLessonCompletion(remainingXp);
      } catch (err) {
        console.warn("Failed to record speaking catch-up XP:", err);
      }
    }
    return {
      accuracyPct: 100,
      passed: true,
      isSaved: true,
      wasAlreadyPassed: false,
      isEarned: finalSpokenCount > 0,
      earnedXp,
      spokenCoverage: readSpokenCoverage(allScriptItemIds),
    };
  }

  const totalBase = Math.max(1, deck.totalQuizQuestions);
  const accuracyPct = Math.round((finalCorrect / totalBase) * 100);
  const level = useAppStore.getState().examLevel;
  const isPassingRun = finalCorrect >= getRequiredCorrect(level, totalBase);
  const lessonXp = finalCorrect * 3 + (isPassingRun ? 10 : 0);
  const passed = isRemediationMode || isWeakMode || isPassingRun;
  const result: ScriptLessonSummaryMeta = {
    accuracyPct,
    passed,
    isSaved: false,
    wasAlreadyPassed: false,
    isEarned: false,
    earnedXp: lessonXp + finalSpeakBonusXp,
    requirement: { level, correct: finalCorrect, total: totalBase },
  };

  await awaitPendingSpeak();
  const isCourseRound = Boolean(deck.round) && !isRemediationMode && !isWeakMode;
  const accessBefore = isCourseRound ? readAccessBeforeRound() : null;
  let record: ScriptRecord | undefined;
  try {
    await recordLessonCompletion(lessonXp, passed, (tx) => {
      if (isRemediationMode) {
        examRepository.clearRemediation(examKey || SCRIPT_PHASE_EXAM_KEY, tx);
      } else if (!isWeakMode) {
        record = recordScriptResult(deck, accuracyPct, isPassingRun, tx);
        if (getLearningPath().scriptTrack === "beside") {
          studyContentRepository.setLastCourseRound("letters", tx);
        }
      }
    });
  } catch (err) {
    console.warn("Failed to store the script lesson result:", err);
    return result;
  }

  result.isSaved = true;
  result.isEarned = passed && isEarnedResult(accuracyPct, 100);
  if (!record) return result;
  result.wasAlreadyPassed = record.passed && !record.isFirstPass;
  if (deck.round) result.roundOutcome = readScriptRoundOutcome(deck.round, accessBefore);
  try {
    const phaseSummary = readScriptPhaseSummary();
    const isFirstPassedLesson =
      record.isFirstLessonPass &&
      phaseSummary.completedCount === 1 &&
      !phaseSummary.isPhaseFullyPassed;
    if (isFirstPassedLesson) markExamLevelOfferWaiting();
    result.scriptProgress = {
      completedLessons: phaseSummary.completedCount,
      totalLessons: phaseSummary.totalCount,
      // A failed early exam ticks off single lessons, so the next one in the list may be done.
      nextLesson: phaseSummary.isPhaseFullyPassed
        ? getNextScriptLesson(deck.lesson.id)
        : phaseSummary.activeLesson,
      isScriptExamPassed: phaseSummary.isPhaseFullyPassed,
    };
  } catch (err) {
    console.warn("Failed to read the script progress:", err);
  }
  return result;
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

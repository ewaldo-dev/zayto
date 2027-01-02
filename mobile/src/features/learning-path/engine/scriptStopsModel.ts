import type { LearningGoal } from "../../../core/preferences/userPreferencesModel";
import { findLearningPhaseForOrder, getLearningPath } from "../../../engine/learningPathMeta";
import type { PhaseProgressSummary } from "../../../engine/learningProgress";
import { getScheduledRounds } from "../../../engine/scriptScheduleModel";
import type { ScriptPhaseSummary } from "../../alphabet/engine/scriptCurriculum";
import type { ScriptRoundDefinition } from "../../alphabet/engine/scriptRounds";
import { describeRound } from "../../alphabet/engine/scriptRoundTexts";

/** The letter rounds that belong to one chapter. */
export interface LetterStop {
  /** `later` waits for the letters of an earlier chapter. */
  state: "done" | "open" | "later";
  rounds: readonly ScriptRoundDefinition[];
  nextRound: ScriptRoundDefinition | null;
  titleNl: string;
  /** Finished rounds, such as "1 van 2". */
  progressNl: string;
}

/** The letters and the script exam, placed between the chapters (ADR-028). */
export interface ScriptStops {
  /** The chapter that the next script step follows, so that its phase stays open. */
  openOrder: number | null;
  lettersAfter: (orderIndex: number) => LetterStop | null;
  hasExamAfter: (orderIndex: number) => boolean;
}

function buildLetterStop(
  rounds: readonly ScriptRoundDefinition[],
  summary: ScriptPhaseSummary
): LetterStop {
  const isPassed = ({ lessonId, number }: ScriptRoundDefinition) =>
    summary.lessons.some(
      (item) => item.lesson.id === lessonId && item.passedRoundNumbers.includes(number)
    );
  const nextRound = rounds.find((round) => !isPassed(round)) ?? null;
  const progressNl = `${rounds.filter(isPassed).length} van ${rounds.length}`;
  return {
    state: !nextRound ? "done" : nextRound.key === summary.nextRound?.key ? "open" : "later",
    rounds,
    nextRound,
    titleNl: nextRound ? describeRound(nextRound).pathNl : `Letters: ${progressNl}`,
    progressNl,
  };
}

/**
 * Null when the script keeps a section of its own: on the path that teaches it first, for the goal
 * to read and write, and after the script exam, when that section folds into its summary card. Also
 * when the next script step belongs to a chapter before the start point, where it would be hidden.
 */
export function buildScriptStops(
  summary: ScriptPhaseSummary,
  goal: LearningGoal,
  phases: readonly PhaseProgressSummary[] = []
): ScriptStops | null {
  const schedule = getLearningPath().scriptSchedule;
  if (!schedule || goal === "read_write" || summary.isPhaseFullyPassed) return null;

  const roundsByOrder = new Map<number, ScriptRoundDefinition[]>();
  for (const { round, chapterOrder } of getScheduledRounds(schedule)) {
    roundsByOrder.set(chapterOrder, [...(roundsByOrder.get(chapterOrder) ?? []), round]);
  }
  const { nextRound } = summary;
  const openOrder = nextRound
    ? ([...roundsByOrder].find(([, rounds]) => rounds.includes(nextRound))?.[0] ?? null)
    : schedule.examAfterOrder;
  const openPhase = openOrder === null ? null : findLearningPhaseForOrder(openOrder);
  if (phases.some((p) => p.isBeforeStart && p.phase.id === openPhase?.id)) return null;

  const stops = new Map(
    [...roundsByOrder].map(([order, rounds]) => [order, buildLetterStop(rounds, summary)])
  );
  return {
    openOrder,
    lettersAfter: (orderIndex) => stops.get(orderIndex) ?? null,
    hasExamAfter: (orderIndex) => schedule.examAfterOrder === orderIndex,
  };
}

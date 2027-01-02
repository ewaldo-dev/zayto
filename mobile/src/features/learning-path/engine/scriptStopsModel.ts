import type { LearningGoal } from "../../../core/preferences/userPreferencesModel";
import { findLearningPhaseForOrder, getLearningPath } from "../../../engine/learningPathMeta";
import { getScheduledRounds } from "../../../engine/scriptScheduleModel";
import type { PhaseProgressSummary } from "../../../engine/learningProgress";
import type {
  ScriptLessonStatusItem,
  ScriptPhaseSummary,
} from "../../alphabet/engine/scriptCurriculum";

/** The script lessons and the script exam, placed between the chapters (ADR-028). */
export interface ScriptStops {
  /** The chapter that the next script step follows, so that its phase stays open. */
  openOrder: number | null;
  lessonsAfter: (orderIndex: number) => ScriptLessonStatusItem[];
  hasExamAfter: (orderIndex: number) => boolean;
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

  const orderByLessonId = new Map(
    [...getScheduledRounds(schedule)].reverse().map((r) => [r.round.lessonId, r.chapterOrder])
  );
  const { activeLesson } = summary;
  const openOrder = activeLesson
    ? (orderByLessonId.get(activeLesson.id) ?? null)
    : schedule.examAfterOrder;
  const openPhase = openOrder === null ? null : findLearningPhaseForOrder(openOrder);
  if (phases.some((p) => p.isBeforeStart && p.phase.id === openPhase?.id)) return null;

  return {
    openOrder,
    lessonsAfter: (orderIndex) =>
      summary.lessons.filter(({ lesson }) => orderByLessonId.get(lesson.id) === orderIndex),
    hasExamAfter: (orderIndex) => schedule.examAfterOrder === orderIndex,
  };
}

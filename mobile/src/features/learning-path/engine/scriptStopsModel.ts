import type { LearningGoal } from "../../../core/preferences/userPreferencesModel";
import { getLearningPath } from "../../../engine/learningPathMeta";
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
 * to read and write, and after the script exam, when that section folds into its summary card.
 */
export function buildScriptStops(
  summary: ScriptPhaseSummary,
  goal: LearningGoal
): ScriptStops | null {
  const schedule = getLearningPath().scriptSchedule;
  if (!schedule || goal === "read_write" || summary.isPhaseFullyPassed) return null;

  const orderByLessonId = new Map(schedule.lessons.map((l) => [l.lessonId, l.fromOrder]));
  const { activeLesson } = summary;
  return {
    openOrder: activeLesson
      ? (orderByLessonId.get(activeLesson.id) ?? null)
      : schedule.examAfterOrder,
    lessonsAfter: (orderIndex) =>
      summary.lessons.filter(({ lesson }) => orderByLessonId.get(lesson.id) === orderIndex),
    hasExamAfter: (orderIndex) => schedule.examAfterOrder === orderIndex,
  };
}

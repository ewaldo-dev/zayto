import type { LessonWithProgress } from "../core/db/repositories";
import type { ScriptPhaseSummary } from "../features/alphabet/engine/scriptCurriculum";
import type { ScriptSchedule } from "./learningPathDefinition";
import {
  type ChapterLockInfo,
  hasVisitedChapter,
  type ScriptNextAction,
} from "./learningProgressModel";

/** The next step of the script itself: its next lesson, or its exam after the last lesson. */
export function buildScriptAction(scriptPhase: ScriptPhaseSummary): ScriptNextAction | null {
  if (scriptPhase.isPhaseFullyPassed) return null;
  if (scriptPhase.isPhaseExamReady) {
    return {
      kind: "script_phase_exam",
      examKey: scriptPhase.phaseExamKey,
      needsRemediation: scriptPhase.phaseExamNeedsRemediation,
    };
  }
  if (!scriptPhase.activeLesson) return null;
  return {
    kind: "script_lesson",
    lesson: scriptPhase.activeLesson,
    completedCount: scriptPhase.completedCount,
    totalCount: scriptPhase.totalCount,
  };
}

interface ScriptScheduleInput {
  schedule: ScriptSchedule;
  scriptPhase: ScriptPhaseSummary;
  playableLessons: readonly LessonWithProgress[];
  /** Without the chapters that a passed phase exam left behind. */
  pathLessons: readonly LessonWithProgress[];
  chapterLocks: Readonly<Record<string, ChapterLockInfo>>;
}

/** The one script step that belongs to where the learner is, or null when none is due yet. */
export function resolveScheduledScriptAction({
  schedule,
  scriptPhase,
  playableLessons,
  pathLessons,
  chapterLocks,
}: ScriptScheduleInput): ScriptNextAction | null {
  const action = buildScriptAction(scriptPhase);
  if (!action) return null;

  const isOpen = (lesson: LessonWithProgress) => !chapterLocks[lesson.id]?.isLocked;
  const current = pathLessons.find(
    (l) => isOpen(l) && (l.chapterState === "upcoming" || l.chapterState === "in_progress")
  );
  const maxOrder = (lessons: readonly LessonWithProgress[]) =>
    Math.max(0, ...lessons.map((l) => l.orderIndex));
  const lastOpenOrder = maxOrder(playableLessons.filter(isOpen));
  // An unfinished chapter can lie behind chapters that are done.
  const visited = playableLessons.filter(hasVisitedChapter);
  const isFinished = (l: LessonWithProgress) =>
    l.chapterState !== "upcoming" && l.chapterState !== "in_progress";

  if (action.kind === "script_phase_exam") {
    const finishedOrder = Math.max(
      current ? current.orderIndex - 1 : lastOpenOrder,
      maxOrder(visited.filter(isFinished))
    );
    return finishedOrder >= schedule.examAfterOrder ? action : null;
  }
  const entry = schedule.lessons.find(({ lessonId }) => lessonId === action.lesson.id);
  const reachedOrder = Math.max(current?.orderIndex ?? lastOpenOrder, maxOrder(visited));
  return entry && entry.fromOrder <= reachedOrder ? action : null;
}

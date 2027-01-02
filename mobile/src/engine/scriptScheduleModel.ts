import type { LessonWithProgress } from "../core/db/repositories";
import {
  type ScriptPhaseSummary,
  SCRIPT_LESSONS,
} from "../features/alphabet/engine/scriptCurriculum";
import {
  type ScriptRoundDefinition,
  SCRIPT_ROUNDS,
} from "../features/alphabet/engine/scriptRounds";
import type { ScriptSchedule } from "./learningPathDefinition";
import { getLearningPath } from "./learningPathMeta";
import {
  type ChapterLockInfo,
  type CourseRound,
  hasVisitedChapter,
  type ScriptExamAction,
  type ScriptNextAction,
} from "./learningProgressModel";

type ScriptLessonAction = Extract<ScriptNextAction, { kind: "script_lesson" }>;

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
  const round = getLearningPath().scriptTrack === "beside" ? scriptPhase.nextRound : null;
  return {
    kind: "script_lesson",
    lesson: SCRIPT_LESSONS.find(({ id }) => id === round?.lessonId) ?? scriptPhase.activeLesson,
    ...(round && { round }),
    completedCount: scriptPhase.completedCount,
    totalCount: scriptPhase.totalCount,
  };
}

interface ScheduledRound {
  round: ScriptRoundDefinition;
  chapterOrder: number;
  /** Share of the words of the chapter that comes first; 0 means after one word round. */
  afterShare: number;
}

/** Spreads the letter rounds evenly over the words of their chapter. */
export function getScheduledRounds({ roundsPerChapter }: ScriptSchedule): ScheduledRound[] {
  const slots = roundsPerChapter.flatMap((count, chapterIdx) =>
    Array.from({ length: count }, (_, idx) => ({
      chapterOrder: chapterIdx + 1,
      afterShare: idx / count,
    }))
  );
  return slots.flatMap((slot, idx) => {
    const round = SCRIPT_ROUNDS[idx];
    return round ? [{ round, ...slot }] : [];
  });
}

interface ScriptScheduleInput {
  schedule: ScriptSchedule;
  scriptPhase: ScriptPhaseSummary;
  playableLessons: readonly LessonWithProgress[];
  /** Without the chapters that a passed phase exam left behind. */
  pathLessons: readonly LessonWithProgress[];
  chapterLocks: Readonly<Record<string, ChapterLockInfo>>;
}

const isUnfinished = ({ chapterState }: LessonWithProgress) =>
  chapterState === "upcoming" || chapterState === "in_progress";

const maxOrder = (lessons: readonly LessonWithProgress[]) =>
  Math.max(0, ...lessons.map((l) => l.orderIndex));

/** An unfinished chapter can lie behind chapters that are done. */
function readPosition({ playableLessons, pathLessons, chapterLocks }: ScriptScheduleInput) {
  const isOpen = (lesson: LessonWithProgress) => !chapterLocks[lesson.id]?.isLocked;
  return {
    current: pathLessons.find((l) => isOpen(l) && isUnfinished(l)),
    lastOpenOrder: maxOrder(playableLessons.filter(isOpen)),
    visited: playableLessons.filter(hasVisitedChapter),
  };
}

/** The script exam once the chapters with letters are behind the learner. */
export function resolveScheduledScriptExam(input: ScriptScheduleInput): ScriptExamAction | null {
  const action = buildScriptAction(input.scriptPhase);
  if (action?.kind !== "script_phase_exam") return null;
  const { current, lastOpenOrder, visited } = readPosition(input);
  const finishedOrder = Math.max(
    current ? current.orderIndex - 1 : lastOpenOrder,
    maxOrder(visited.filter((l) => !isUnfinished(l)))
  );
  return finishedOrder >= input.schedule.examAfterOrder ? action : null;
}

/** The letter round whose turn it is: due where the learner is, and words came last. */
export function resolveLetterTurn(
  input: ScriptScheduleInput,
  lastCourseRound: CourseRound | null
): ScriptLessonAction | null {
  const action = buildScriptAction(input.scriptPhase);
  if (lastCourseRound !== "words" || action?.kind !== "script_lesson") return null;
  const next = getScheduledRounds(input.schedule).find(({ round }) => round === action.round);
  if (!next) return null;

  const { current, lastOpenOrder, visited } = readPosition(input);
  const reachedOrder = Math.max(current?.orderIndex ?? lastOpenOrder, maxOrder(visited));
  if (next.chapterOrder !== reachedOrder) return next.chapterOrder < reachedOrder ? action : null;
  const chapter = input.playableLessons.find((l) => l.orderIndex === reachedOrder);
  if (!chapter || chapter.learnedWords === 0) return null;
  return chapter.learnedWords >= next.afterShare * chapter.totalWords ? action : null;
}

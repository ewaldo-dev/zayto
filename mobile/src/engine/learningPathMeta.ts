import type { LearningGoal } from "../core/preferences/userPreferencesModel";
import {
  LEARNING_PATH,
  type LearningPathDefinition,
  type LearningPhase,
} from "./learningPathDefinition";
import { RENEWED_LEARNING_PATH } from "./renewedLearningPath";

export type { LearningPhase } from "./learningPathDefinition";

export const PARKED_LESSON_MIN_ORDER_INDEX = 98;

let hasRenewedChapters = false;

/** Set once per start, from what the database holds: see `chooseLearningPath()`. */
export function setRenewedChaptersAvailable(isAvailable: boolean): void {
  hasRenewedChapters = isAvailable;
}

/** The path the learner follows. Read it when you need it, never once while a module loads. */
export function getLearningPath(): LearningPathDefinition {
  return hasRenewedChapters ? RENEWED_LEARNING_PATH : LEARNING_PATH;
}

/** This learner gets no speaking exercises. The path that teaches the script first knows no goal. */
export function isReadWriteOnly(goal: LearningGoal): boolean {
  return getLearningPath().scriptTrack === "beside" && goal === "read_write";
}

export function findLearningPhase(phaseId: number): LearningPhase | null {
  return getLearningPath().phases.find((phase) => phase.id === phaseId) ?? null;
}

/** The phase after this one, or null after the last phase. */
export function findNextLearningPhase(phaseId: number): LearningPhase | null {
  const { phases } = getLearningPath();
  const index = phases.findIndex((phase) => phase.id === phaseId);
  return index < 0 ? null : (phases[index + 1] ?? null);
}

/** "Deel 2": the first part after the script, which the path itself starts with. */
export function getFirstCurriculumPartLabelNl(): string {
  return `Deel ${getLearningPath().parts[0].partNumber}`;
}

/** The exam of Part 1 (the script). That part is not a phase of the learning path. */
export const SCRIPT_PHASE_EXAM_KEY = "phase_script";

/** The key of a phase exam in `exam_results` and `exam_sessions`. */
export function phaseExamKey(phaseId: number): string {
  return `phase_${phaseId}`;
}

/** The phase id of a phase exam key, or null for any other key, `phase_script` included. */
export function parsePhaseExamKey(examKey: string): number | null {
  const match = /^phase_([1-9]\d*)$/.exec(examKey);
  return match ? Number(match[1]) : null;
}

export function isActivePathLesson(lesson: { coursePart: number; orderIndex: number }): boolean {
  return lesson.coursePart > 0 && lesson.orderIndex < PARKED_LESSON_MIN_ORDER_INDEX;
}

/** A chapter that only belonged to the path before this one (ADR-029). */
export function isPreviousPathLesson(lesson: { coursePart: number; orderIndex: number }): boolean {
  const { previousPath } = getLearningPath();
  return (
    previousPath !== null &&
    lesson.coursePart === 0 &&
    lesson.orderIndex > previousPath.lessonOrderOffset
  );
}

/** Whether an exam belongs to this path. `lessonIds` are the chapters that it can know. */
export function isKnownExamKey(examKey: string, lessonIds: ReadonlySet<string>): boolean {
  if (examKey === SCRIPT_PHASE_EXAM_KEY) return true;
  if (examKey.startsWith("chapter_")) return lessonIds.has(examKey.slice("chapter_".length));
  const phaseId = parsePhaseExamKey(examKey);
  return phaseId !== null && findLearningPhase(phaseId) !== null;
}

export function findLearningPhaseForOrder(orderIndex: number): LearningPhase | null {
  return (
    getLearningPath().phases.find(
      (phase) => orderIndex >= phase.minOrder && orderIndex <= phase.maxOrder
    ) ?? null
  );
}

/** Null for `startPhaseId` means that the learner starts at the first phase (ADR-029). */
export function isPhaseBeforeStart(phaseId: number, startPhaseId: number | null): boolean {
  if (startPhaseId === null) return false;
  const { phases } = getLearningPath();
  const phaseIndex = phases.findIndex((phase) => phase.id === phaseId);
  const startIndex = phases.findIndex((phase) => phase.id === startPhaseId);
  return phaseIndex >= 0 && startIndex >= 0 && phaseIndex < startIndex;
}

/**
 * The learner moved on from the phase of this chapter: they passed its exam or start after it.
 * Its unpassed chapters stay open, and never limit or steer the path (ADR-025, ADR-029).
 */
export function isChapterLeftBehind(
  orderIndex: number,
  isExamPassed: (examKey: string) => boolean,
  startPhaseId: number | null
): boolean {
  const phase = findLearningPhaseForOrder(orderIndex);
  if (!phase) return false;
  return isExamPassed(phaseExamKey(phase.id)) || isPhaseBeforeStart(phase.id, startPhaseId);
}

/** The chapter title without an optional duplicate prefix like "Les 3: ". */
export function getShortLessonTitle(titleNl: string): string {
  return titleNl.replace(/^Les\s+\d+\s*:\s*/i, "").trim();
}

export interface LessonRoundMeta {
  totalRounds: number;
  completedRounds: number;
  currentRound: number;
}

/** New words in a normal lesson round. A dialogue sentence can raise one round to 5. */
export const LESSON_ROUND_WORDS = 4;

export function getDisplayPhaseNumber(phaseId: number): number {
  const phase = findLearningPhase(phaseId);
  if (!phase) throw new Error(`Unknown learning phase ${phaseId}.`);
  return phase.displayNumber;
}

export function estimateRoundMinutes(
  totalWords: number,
  learnedWords: number,
  batchSize = LESSON_ROUND_WORDS
): number {
  const remaining = Math.max(1, totalWords - learnedWords);
  const roundSize = Math.min(batchSize, remaining);
  return Math.max(2, Math.min(5, Math.ceil(roundSize * 0.75)));
}

export function getLessonRoundMeta(
  learnedWords: number,
  totalWords: number,
  batchSize = LESSON_ROUND_WORDS
): LessonRoundMeta {
  const totalRounds = Math.max(1, Math.ceil(totalWords / batchSize));
  const completedRounds =
    totalWords > 0 && learnedWords >= totalWords
      ? totalRounds
      : Math.min(totalRounds - 1, Math.floor(learnedWords / batchSize));
  const currentRound = Math.min(totalRounds, completedRounds + 1);
  return { totalRounds, completedRounds, currentRound };
}

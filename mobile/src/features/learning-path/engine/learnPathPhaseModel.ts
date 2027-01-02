import type { ChapterStoryProgress } from "../../../core/db/repositories";
import { formatChapterCountsNl } from "../../../engine/chapterCountsFormatter";
import {
  getLessonRoundMeta,
  getLearningPath,
  getShortLessonTitle,
  LessonRoundMeta,
} from "../../../engine/learningPathMeta";
import type { PhaseChapter, PhaseProgressSummary } from "../../../engine/learningProgress";
import type { ChapterStoryDefinition } from "../../chapter-story/model/chapterStoryCurriculum";
import type { ChapterStoryRailState } from "../../chapter-story/model/chapterStoryModel";
import {
  getChapterStoryAfterLesson,
  resolveChapterStoryStatus,
} from "../../chapter-story/model/chapterStoryModel";

import type { PathConnectorState } from "../components/PathRailNode";

const MAX_CHAPTERS_PER_BLOCK = 4;

export interface ChapterNodeModel {
  lesson: PhaseChapter;
  shortTitle: string;
  roundMeta: LessonRoundMeta;
  /** Status under the title of a chapter in a phase the learner already passed. */
  statusNoteNl: string | undefined;
  isSkipped: boolean;
  isBeforeStart: boolean;
  isLocked: boolean;
  isPassed: boolean;
  isNeedsRemediation: boolean;
  isReadyForExam: boolean;
  isCurrent: boolean;
  isFirst: boolean;
  anchoredStory: ChapterStoryDefinition | null;
  anchoredStoryState: ChapterStoryRailState | null;
  anchoredStoryProgress: ChapterStoryProgress | undefined;
}

export interface RailConnectorsInput {
  isFirst: boolean;
  isPassed: boolean;
  isCurrentOrReady: boolean;
  prevPassed?: boolean;
}

/**
 * Resolves top and bottom timeline rail connector states for both Part 1 script
 * lessons and Part 2+ chapters so every shared segment uses one uniform color.
 */
export function resolveRailConnectors({
  isFirst,
  isPassed,
  isCurrentOrReady,
  prevPassed = false,
}: RailConnectorsInput): {
  topConnector: PathConnectorState;
  bottomConnector: PathConnectorState;
} {
  const topConnector: PathConnectorState = isFirst
    ? "hidden"
    : isPassed || isCurrentOrReady || prevPassed
      ? "completed"
      : "default";
  const bottomConnector: PathConnectorState = isPassed ? "completed" : "default";

  return { topConnector, bottomConnector };
}

export interface ChapterNodeModelInput {
  lesson: PhaseChapter;
  isFirst: boolean;
  activeLessonId: string | null;
  completedStories: Record<string, ChapterStoryProgress>;
}

/**
 * Resolves the rail state, round metadata, and anchored chapter story for a single
 * chapter node so the component only renders precomputed state.
 */
export function buildChapterNodeModel(input: ChapterNodeModelInput): ChapterNodeModel {
  const { lesson, isFirst, activeLessonId, completedStories } = input;

  const isPassed = lesson.displayStatus === "passed";
  const isSkipped = lesson.displayStatus === "skipped";
  const isNeedsRemediation = lesson.displayStatus === "needs_remediation";
  const isReadyForExam = lesson.displayStatus === "ready_for_exam" || isNeedsRemediation;
  const isResumedInProgress = lesson.isResumed && lesson.displayStatus === "in_progress";
  const anchoredStory = getChapterStoryAfterLesson(lesson.id);

  return {
    lesson,
    shortTitle: getShortLessonTitle(lesson.titleNl),
    roundMeta: getLessonRoundMeta(lesson.learnedWords, lesson.totalWords),
    statusNoteNl: isSkipped
      ? lesson.isRecommended
        ? "Overgeslagen, aangeraden"
        : "Overgeslagen"
      : isResumedInProgress
        ? "Bezig"
        : undefined,
    isSkipped,
    isBeforeStart: lesson.displayStatus === "before_start",
    isLocked: lesson.displayStatus === "locked",
    isPassed,
    isNeedsRemediation,
    isReadyForExam,
    isCurrent: activeLessonId === lesson.id && !isPassed,
    isFirst,
    anchoredStory,
    anchoredStoryState: anchoredStory
      ? resolveChapterStoryStatus(anchoredStory, lesson, completedStories)
      : null,
    anchoredStoryProgress: anchoredStory ? completedStories[anchoredStory.id] : undefined,
  };
}

/**
 * A phase renders as locked when it is not unlocked yet, or when Phase 1 is still
 * behind the Part 1 script gate.
 */
export function resolvePhaseLockedForDisplay(
  phaseId: number,
  isPhaseUnlocked: boolean,
  isScriptGateActive: boolean
): boolean {
  return !isPhaseUnlocked || (phaseId === getLearningPath().phases[0].id && isScriptGateActive);
}

/**
 * Splits a phase into the fewest blocks of at most four chapters, as equal as possible
 * with the larger blocks first. Purely visual: locks and exams still follow the phase.
 */
export function splitPhaseIntoBlocks<T>(chapters: readonly T[]): T[][] {
  const blockCount = Math.ceil(chapters.length / MAX_CHAPTERS_PER_BLOCK);
  const blocks: T[][] = [];
  let start = 0;
  for (let remaining = blockCount; remaining > 0; remaining--) {
    const size = Math.ceil((chapters.length - start) / remaining);
    blocks.push(chapters.slice(start, start + size));
    start += size;
  }
  return blocks;
}

export function formatBlockHeaderNl(
  blockNumber: number,
  passedChapters: number,
  totalChapters: number
): string {
  const remaining = totalChapters - passedChapters;
  if (remaining === 0) return `Blok ${blockNumber} klaar`;
  const chaptersNl = `${remaining} ${remaining === 1 ? "hoofdstuk" : "hoofdstukken"}`;
  return `Blok ${blockNumber}: ${passedChapters > 0 ? "nog " : ""}${chaptersNl}`;
}

/**
 * Compact progress meta line for a collapsed phase row, whose exam is passed.
 */
export function buildCollapsedPhaseScoreText(phase: PhaseProgressSummary): string {
  const countsNl = formatChapterCountsNl(phase) ?? `${phase.passedChapters}/${phase.totalChapters}`;
  return `${countsNl}, toets ${phase.phaseExamBestScore ?? 100}%`;
}

/**
 * Dutch screen-reader label for the collapsed phase row.
 */
export function buildCollapsedPhaseAccessibilityLabel(
  displayPhaseNum: number,
  phaseTitle: string,
  scoreText: string
): string {
  return `Fase ${displayPhaseNum}: ${phaseTitle}, ${scoreText}. Tik om uit te klappen`;
}

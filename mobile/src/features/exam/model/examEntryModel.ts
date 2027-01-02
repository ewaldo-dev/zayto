import {
  type ExamLevel,
  formatBestScoreNl,
  formatExamEffortNl,
} from "../../../core/config/examLevelOptions";
import {
  CHAPTER_EXAM_QUESTION_COUNT,
  CHAPTER_EXAM_TIME_LIMIT_SEC,
  PHASE_EXAM_QUESTION_COUNT,
  PHASE_EXAM_TIME_LIMIT_SEC,
} from "../../../engine/examEngine";
import type { ExamType } from "../../../db/schema";
import { findNextLearningPhase } from "../../../engine/learningPathMeta";
import type { PhaseProgressSummary } from "../../../engine/learningProgress";

export type ExamEntryState = "early_start" | "repeat_start" | "exam";

export const EARLY_START_INTRO_NL =
  "Je hebt nog niet alle lessen van deze fase gedaan. Ken je de stof al, dan kun je de toets nu doen.";

export const REPEAT_START_INTRO_NL =
  "Je hebt deze toets al gehaald. Je kunt hem opnieuw doen om te oefenen.";

export interface ExamEntryInput {
  /** The phase of the requested exam, or null for a chapter exam or an unknown key. */
  phase: PhaseProgressSummary | null;
  /** Also true for an expired session: the exam screen then books it as a timed-out attempt. */
  hasRestorableSession: boolean;
  needsRemediation: boolean;
  isPassed: boolean;
}

/** A start screen comes first only when nothing is open and the exam is early or a repeat. */
export function resolveExamEntryState(input: ExamEntryInput): ExamEntryState {
  if (input.hasRestorableSession || input.needsRemediation) return "exam";
  if (input.isPassed) return "repeat_start";
  return input.phase?.isPhaseExamEarly ? "early_start" : "exam";
}

/** Exactly three short lines: the effort, what passing changes, and what failing does not. */
export function buildEarlyStartOutcomesNl(
  phase: PhaseProgressSummary,
  isLastPhase: boolean,
  level: ExamLevel
): [string, string, string] {
  const skipCount = phase.totalChapters - phase.passedChapters;
  const skipNl =
    skipCount === 1
      ? "1 hoofdstuk wordt overgeslagen"
      : `${skipCount} hoofdstukken worden overgeslagen`;
  const nextPhase = findNextLearningPhase(phase.phase.id);
  return [
    formatExamEffortNl(level, PHASE_EXAM_QUESTION_COUNT, PHASE_EXAM_TIME_LIMIT_SEC),
    phase.isBeforeStart
      ? "Gehaald: deze fase telt als behaald, je startpunt blijft gelijk"
      : isLastPhase || !nextPhase
        ? `Gehaald: je rondt de cursus af en ${skipNl}`
        : `Gehaald: Fase ${nextPhase.displayNumber} gaat open en ${skipNl}`,
    "Niet gehaald: je lessen en woorden blijven zoals ze zijn",
  ];
}

export function buildRepeatStartOutcomesNl(
  examType: ExamType,
  level: ExamLevel,
  result: { bestScore: number; passedLevel: ExamLevel | null }
): [string, string, string] {
  const isChapter = examType === "chapter";
  const questionCount = isChapter ? CHAPTER_EXAM_QUESTION_COUNT : PHASE_EXAM_QUESTION_COUNT;
  const timeLimitSec = isChapter ? CHAPTER_EXAM_TIME_LIMIT_SEC : PHASE_EXAM_TIME_LIMIT_SEC;
  return [
    formatExamEffortNl(level, questionCount, timeLimitSec),
    formatBestScoreNl(result.bestScore, result.passedLevel),
    isChapter
      ? "Niet gehaald: je eerdere resultaat blijft staan en je fouten komen terug in de herhaling"
      : "Niet gehaald: je eerdere resultaat blijft staan",
  ];
}

export function buildPhaseExamResultNoteNl(
  passed: boolean,
  phase: PhaseProgressSummary | null,
  isLastPhase: boolean,
  checksSkippedWords = false,
  wasBeforeStart = false
): string | undefined {
  if (!passed) return "Je lessen en woorden zijn niet veranderd.";
  // Without the stored result the next phase is not open, so never claim it.
  if (!phase?.phaseExamPassed) return undefined;
  if (wasBeforeStart) return "Deze fase telt nu als behaald. Je startpunt blijft gelijk.";
  const nextPhase = findNextLearningPhase(phase.phase.id);
  const openedNl =
    isLastPhase || !nextPhase
      ? "De cursus is afgerond."
      : `Fase ${nextPhase.displayNumber} is open.`;
  if (phase.skippedChapters === 0) return openedNl;
  const skippedNl =
    phase.skippedChapters === 1
      ? "1 hoofdstuk overgeslagen, je vindt het terug in het leerpad."
      : `${phase.skippedChapters} hoofdstukken overgeslagen, je vindt ze terug in het leerpad.`;
  // The setting is still hidden before the first skip, so this is where the learner hears of it.
  const checkNl =
    checksSkippedWords && !isLastPhase
      ? " Soms vragen we in een les zo'n woord. Uitzetten kan in Instellingen."
      : "";
  return `${openedNl} ${skippedNl}${checkNl}`;
}

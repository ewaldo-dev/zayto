import {
  type ExamLevel,
  formatBestScoreNl,
  formatExamEffortNl,
} from "../../../core/config/examLevelOptions";
import {
  CHAPTER_EXAM_QUESTION_COUNT,
  CHAPTER_EXAM_TIME_LIMIT_SEC,
  type ExamQuestion,
} from "../../../engine/examEngine";
import { getPhaseExamSize } from "../../../engine/examSize";
import type { ExamType } from "../../../db/schema";
import { findNextLearningPhase } from "../../../engine/learningPathMeta";
import type { PhaseProgressSummary } from "../../../engine/learningProgress";

export type ExamEntryState = "early_start" | "repeat_start" | "exam";

export const EARLY_START_INTRO_NL =
  "Je hebt nog niet alle lessen van deze fase gedaan. Ken je de stof al, dan kun je de toets nu doen.";

export const REPEAT_START_INTRO_NL =
  "Je hebt deze toets al gehaald. Je kunt hem opnieuw doen om te oefenen.";

export const NEW_START_INTRO_NL = "De tijd gaat pas lopen als je start.";

/** One line on the start screen for each part of the exam. */
export interface ExamPartNl {
  labelNl: string;
  count: number;
  noteNl?: string;
}

/** Counted in the exam that is waiting, so the start screen never promises something else. */
export function describeExamParts(questions: readonly ExamQuestion[]): {
  parts: ExamPartNl[];
  noteNl?: string;
} {
  const countOf = (pillar: ExamQuestion["pillar"]) =>
    questions.filter((question) => question.pillar === pillar).length;
  const reading = countOf("serto_reading");
  const letters = questions.filter((question) => question.type === "letter_to_sound").length;
  const readingNotes = [
    letters > 0 && `waarvan ${letters} losse ${letters === 1 ? "letter" : "letters"}`,
    questions[0]?.examScriptMode === "mixed_few" && "telt alleen mee in je totaal",
  ].filter(Boolean);
  const parts: ExamPartNl[] = [
    {
      labelNl: "Serto lezen",
      count: reading,
      ...(readingNotes.length > 0 && { noteNl: readingNotes.join(", ") }),
    },
    { labelNl: "Luisteren", count: countOf("listening") },
    { labelNl: "Zelf maken", count: countOf("production") },
  ];
  return {
    parts: parts.filter((part) => part.count > 0),
    ...(reading === 0 && { noteNl: "Nog zonder Serto: je leert de letters nog." }),
  };
}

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
  level: ExamLevel,
  size = getPhaseExamSize()
): [string, string, string] {
  const skipCount = phase.totalChapters - phase.passedChapters;
  const skipNl =
    skipCount === 1
      ? "1 hoofdstuk wordt overgeslagen"
      : `${skipCount} hoofdstukken worden overgeslagen`;
  const nextPhase = findNextLearningPhase(phase.phase.id);
  return [
    formatExamEffortNl(level, size.questionCount, size.timeLimitSec),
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
  const { questionCount, timeLimitSec } = isChapter
    ? { questionCount: CHAPTER_EXAM_QUESTION_COUNT, timeLimitSec: CHAPTER_EXAM_TIME_LIMIT_SEC }
    : getPhaseExamSize();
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

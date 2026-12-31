/** How strict every exam is. The questions stay the same, only the pass mark changes. */
export type ExamLevel = "lenient" | "normal" | "strict";

/** Most lenient first, so the index also ranks the levels. */
export const EXAM_LEVELS: readonly ExamLevel[] = ["lenient", "normal", "strict"];

export const DEFAULT_EXAM_LEVEL: ExamLevel = "normal";

const TOTAL_PASS_PCT: Readonly<Record<ExamLevel, number>> = {
  lenient: 65,
  normal: 75,
  strict: 90,
};

const PILLAR_PASS_PCT: Readonly<Record<ExamLevel, number>> = {
  lenient: 50,
  normal: 60,
  strict: 60,
};

const TITLES_NL: Readonly<Record<ExamLevel, string>> = {
  lenient: "Soepel",
  normal: "Normaal",
  strict: "Streng",
};

export const EXAM_LEVEL_TITLE_NL = "Toetsnorm";
export const EXAM_LEVEL_CHOICE_TITLE_NL = "Kies je toetsnorm";
export const EXAM_LEVEL_HINT_NL =
  "De vragen blijven gelijk. Je hebt ook genoeg goede antwoorden per onderdeel nodig.";

export const EXAM_LEVEL_SAVE_FAILED_NL =
  "Je toetsnorm kon niet worden opgeslagen. Probeer het opnieuw.";

export function isExamLevel(value: unknown): value is ExamLevel {
  return EXAM_LEVELS.some((level) => level === value);
}

export function isStricterExamLevel(level: ExamLevel, other: ExamLevel): boolean {
  return EXAM_LEVELS.indexOf(level) > EXAM_LEVELS.indexOf(other);
}

/** Smallest number of correct answers that reaches `pct`, in whole numbers only. */
export function getCorrectCountForPct(pct: number, total: number): number {
  return total <= 0 ? 0 : Math.floor((pct * total + 99) / 100);
}

export function getRequiredCorrect(level: ExamLevel, total: number): number {
  return getCorrectCountForPct(TOTAL_PASS_PCT[level], total);
}

export function getRequiredPillarCorrect(level: ExamLevel, total: number): number {
  return getCorrectCountForPct(PILLAR_PASS_PCT[level], total);
}

/** For places without an exam at hand, such as "Normaal (75%)". */
export function getExamLevelSummaryNl(level: ExamLevel): string {
  return `${TITLES_NL[level]} (${TOTAL_PASS_PCT[level]}%)`;
}

/** Such as "9 van de 12 goed". */
export function formatRequiredCorrectNl(level: ExamLevel, total: number): string {
  return `${getRequiredCorrect(level, total)} van de ${total} goed`;
}

/** Such as "9 van de 12 goed nodig en genoeg per onderdeel", for a card without a start screen. */
export function formatExamRequirementNl(level: ExamLevel, total: number): string {
  return `${formatRequiredCorrectNl(level, total)} nodig en genoeg per onderdeel`;
}

/** First line of a start screen: the effort and what it takes to pass. */
export function formatExamEffortNl(level: ExamLevel, total: number, timeLimitSec: number): string {
  const required = getRequiredCorrect(level, total);
  return `${total} vragen in ${timeLimitSec / 60} minuten, ${required} goed nodig en genoeg per onderdeel`;
}

/** `passedLevel` is null for exams passed before levels existed. */
export function formatBestScoreNl(bestScore: number, passedLevel: ExamLevel | null): string {
  return passedLevel
    ? `Gehaald op ${TITLES_NL[passedLevel].toLowerCase()}, beste score ${bestScore}%`
    : `Je beste score is ${bestScore}%`;
}

/** Below the final score of an attempt; `level` is the level of that attempt. */
export function formatExamLevelResultNl(level: ExamLevel, total: number, passed: boolean): string {
  const levelNl = TITLES_NL[level].toLowerCase();
  return passed
    ? `Gehaald op ${levelNl}`
    : `Nodig op ${levelNl}: ${getRequiredCorrect(level, total)} van de ${total}`;
}

/** The minimum only explains a failed exam. */
export function formatPillarSectionLabelNl(
  labelNl: string,
  level: ExamLevel,
  passed: boolean
): string {
  return passed ? labelNl : `${labelNl} (minstens ${PILLAR_PASS_PCT[level]}% per onderdeel)`;
}

/** The button on a failed result, which also confirms a new choice. */
export function formatExamLevelChangeNl(attemptLevel: ExamLevel, nextLevel: ExamLevel): string {
  return attemptLevel === nextLevel
    ? "Toetsnorm aanpassen"
    : `Volgende poging: ${TITLES_NL[nextLevel]} (wijzigen)`;
}

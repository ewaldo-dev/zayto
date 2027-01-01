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

/** The same on every level, so the rule fits in one sentence. */
const PILLAR_PASS_PCT = 50;

const TITLES_NL: Readonly<Record<ExamLevel, string>> = {
  lenient: "Soepel",
  normal: "Normaal",
  strict: "Streng",
};

export const EXAM_LEVEL_TITLE_NL = "Toetsnorm";
export const EXAM_LEVEL_CHOICE_TITLE_NL = "Kies je toetsnorm";
export const EXAM_LEVEL_HINT_NL =
  "Geldt voor schriftlessen en toetsen. De vragen blijven gelijk. Bij toetsen heb je ook bij elk onderdeel minstens de helft goed nodig.";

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

/** Half of the questions of one pillar, rounded up. */
export function getRequiredPillarCorrect(total: number): number {
  return getCorrectCountForPct(PILLAR_PASS_PCT, total);
}

/** Why a script lesson was not passed, which has no sections. */
export function formatLessonShortfallNl(level: ExamLevel, correct: number, total: number): string {
  const required = getRequiredCorrect(level, total);
  return `Je had ${correct} van de ${total} goed. Voor je toetsnorm ${getExamLevelSummaryNl(level)} heb je er ${required} nodig.`;
}

/** For places without an exam at hand, such as "Normaal (75%)". */
export function getExamLevelSummaryNl(level: ExamLevel): string {
  return `${TITLES_NL[level]} (${TOTAL_PASS_PCT[level]}%)`;
}

/** Such as "9 van de 12 goed". */
export function formatRequiredCorrectNl(level: ExamLevel, total: number): string {
  return `${getRequiredCorrect(level, total)} van de ${total} goed`;
}

/** Such as "9 van de 12 goed nodig", short enough for a card. */
export function formatExamRequirementNl(level: ExamLevel, total: number): string {
  return `${formatRequiredCorrectNl(level, total)} nodig`;
}

/** First line of a start screen: the effort and what it takes to pass. */
export function formatExamEffortNl(level: ExamLevel, total: number, timeLimitSec: number): string {
  const required = getRequiredCorrect(level, total);
  return `${total} vragen in ${timeLimitSec / 60} minuten. Je hebt ${required} goede antwoorden nodig, en minstens de helft per onderdeel.`;
}

/** `passedLevel` is null for exams passed before levels existed. */
export function formatBestScoreNl(bestScore: number, passedLevel: ExamLevel | null): string {
  return passedLevel
    ? `Gehaald op ${TITLES_NL[passedLevel].toLowerCase()}, beste score ${bestScore}%`
    : `Je beste score is ${bestScore}%`;
}

/** Below the total of an attempt; `level` is the level of that attempt. */
export function formatExamLevelResultNl(level: ExamLevel, total: number, passed: boolean): string {
  const levelNl = TITLES_NL[level].toLowerCase();
  return passed
    ? `gehaald op ${levelNl}`
    : `nodig op ${levelNl}: ${getRequiredCorrect(level, total)}`;
}

/** The button on a failed result, which also confirms a new choice. */
export function formatExamLevelChangeNl(attemptLevel: ExamLevel, nextLevel: ExamLevel): string {
  return attemptLevel === nextLevel
    ? "Toetsnorm aanpassen"
    : `Volgende poging: ${TITLES_NL[nextLevel]} (wijzigen)`;
}

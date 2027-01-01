import {
  LEARNING_PATH,
  type LearningPathDefinition,
  type LearningPhase,
} from "./learningPathDefinition";

export { LEARNING_PHASES, type LearningPhase } from "./learningPathDefinition";

export const PARKED_LESSON_MIN_ORDER_INDEX = 98;

/** The path the learner follows. Read it when you need it, never once while a module loads. */
export function getLearningPath(): LearningPathDefinition {
  return LEARNING_PATH;
}

export function findLearningPhase(phaseId: number): LearningPhase | null {
  return getLearningPath().phases.find((phase) => phase.id === phaseId) ?? null;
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

/** True for every phase exam, `phase_script` included. */
export function isAnyPhaseExamKey(examKey: string): boolean {
  return examKey === SCRIPT_PHASE_EXAM_KEY || parsePhaseExamKey(examKey) !== null;
}

export function isActivePathLesson(lesson: { coursePart: number; orderIndex: number }): boolean {
  return lesson.coursePart > 0 && lesson.orderIndex < PARKED_LESSON_MIN_ORDER_INDEX;
}

export function findLearningPhaseForOrder(orderIndex: number): LearningPhase | null {
  return (
    getLearningPath().phases.find(
      (phase) => orderIndex >= phase.minOrder && orderIndex <= phase.maxOrder
    ) ?? null
  );
}

/** The phase exam that covers this chapter, or null for a chapter outside the path. */
export function findPhaseExamKeyForOrder(orderIndex: number): string | null {
  const phase = findLearningPhaseForOrder(orderIndex);
  return phase ? phaseExamKey(phase.id) : null;
}

export const SHORT_LESSON_TITLES: Record<number, string> = {
  1: "Hallo & bedankt",
  2: "Ouders, oom & opa",
  3: "Water, brood & gastvrijheid",
  4: "Een huis bouwen",
  5: "Voorstellen & hoe gaat het?",
  6: "Over je familie vertellen",
  7: "Boodschappen & aan tafel",
  8: "Klokkijken & dagdelen",
  9: "Op straat & kennismaken",
  10: "Familie in de diaspora",
  11: "Bouwen & wonen",
  12: "Koken & ingrediënten",
  13: "Afspreken & dagindeling",
  14: "Hoe voel je je?",
  15: "Hoofd & zintuigen",
  16: "Bellen met familie",
  17: "In de klas",
  18: "Kalender & seizoenen",
  19: "Kleding & kleuren",
  20: "Het lichaam & bewegen",
  21: "Bij de dokter",
  22: "Leren & taalcursus",
  23: "Kleding passen & kopen",
  24: "Op bezoek op het dorp",
  25: "Feestdagen & Kerstmis",
  26: "Tijd & planning",
  27: "Pijn & klachten",
  28: "School & vakken",
  29: "In de kledingkast",
  30: "Sport & vrije tijd",
  31: "Gezond & fit blijven",
  32: "Praten over studie",
  33: "Complimenten & stijl",
  34: "Liefde & huwelijk",
  35: "Reis naar Tur Abdin",
  36: "Klimaat & water",
  37: "Van Tur Abdin naar Berlijn",
  38: "Studie & opleiding",
  39: "Rijbewijs & verkeer",
  40: "Vrije tijd II",
  41: "Eten & drinken II",
  42: "Media & nieuws",
  43: "Apps & berichten",
  44: "Contact & gesprekken",
  45: "Moderne communicatie",
};

export function getShortLessonTitle(orderIndex: number, fallbackTitleNl: string): string {
  return SHORT_LESSON_TITLES[orderIndex] ?? getCleanLessonTitle(fallbackTitleNl);
}

/**
 * Removes an optional duplicate prefix like "Les 3: " from the Dutch lesson title.
 */
function getCleanLessonTitle(titleNl: string): string {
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

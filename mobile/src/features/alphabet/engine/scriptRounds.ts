import type { ScriptLessonId } from "./scriptCurriculum";

/** One short letter round. A script lesson is done once all of its rounds are passed. */
export interface ScriptRoundDefinition {
  /** Part of the stored milestone key, so it never changes. */
  key: string;
  lessonId: ScriptLessonId;
  /** Counts from 1 within the lesson. */
  number: number;
  /** `order_syriac` of the letters, in teaching order. */
  orders: readonly number[];
  vowelIds: readonly string[];
}

/** Pinned on purpose: progress is stored per round, so these limits never move. */
const LETTER_ROUNDS: readonly [ScriptLessonId, readonly (readonly number[])[]][] = [
  ["script_01_letters_a", [[1, 2, 4], [7, 9], [10, 11]]], // prettier-ignore
  ["script_02_letters_b", [[13, 14, 15], [16, 18, 19], [20, 21]]], // prettier-ignore
  ["script_03_letters_c", [[22, 23, 25], [26, 27], [28, 30]]], // prettier-ignore
  ["script_04_joining_forms", [[1, 7, 10], [2, 16, 18, 19]]], // prettier-ignore
  ["script_04_forms_begadkefat", [[3, 5, 6], [8, 12, 17], [24, 29, 31]]], // prettier-ignore
];

const VOWEL_ROUNDS: readonly (readonly string[])[] = [
  ["vowel_surayt_06", "vowel_surayt_07", "vowel_surayt_08"],
  ["vowel_surayt_09", "vowel_surayt_10"],
  ["vowel_letter_11", "vowel_letter_12"],
];

function buildRound(
  lessonId: ScriptLessonId,
  index: number,
  signs: Pick<ScriptRoundDefinition, "orders" | "vowelIds">
): ScriptRoundDefinition {
  return { key: `${lessonId}_${index + 1}`, lessonId, number: index + 1, ...signs };
}

/** In teaching order. */
export const SCRIPT_ROUNDS: readonly ScriptRoundDefinition[] = [
  ...LETTER_ROUNDS.flatMap(([lessonId, rounds]) =>
    rounds.map((orders, index) => buildRound(lessonId, index, { orders, vowelIds: [] }))
  ),
  ...VOWEL_ROUNDS.map((vowelIds, index) =>
    buildRound("script_05_vowels_zowe", index, { orders: [], vowelIds })
  ),
];

export function getScriptRoundsOfLesson(lessonId: string): readonly ScriptRoundDefinition[] {
  return SCRIPT_ROUNDS.filter((round) => round.lessonId === lessonId);
}

export function findScriptRound(lessonId: string, number: number): ScriptRoundDefinition | null {
  return (
    SCRIPT_ROUNDS.find((round) => round.lessonId === lessonId && round.number === number) ?? null
  );
}

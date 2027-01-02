import type { LearningGoal } from "../core/preferences/userPreferencesModel";
import type { ScriptPhaseSummary } from "../features/alphabet/engine/scriptCurriculum";
import { SCRIPT_ROUNDS } from "../features/alphabet/engine/scriptRounds";
import { cleanSertoDisplay } from "../theme/typography";
import type { ScriptTrack } from "./learningPathDefinition";

/** Syriac letter to its `order_syriac`, the number that the script lessons teach. */
const BASE_LETTER_ORDER: Readonly<Record<string, number>> = {
  "\u0710": 1,
  "\u0712": 2,
  "\u0713": 4,
  "\u0714": 6,
  "\u0715": 7,
  "\u0717": 9,
  "\u0718": 10,
  "\u0719": 11,
  "\u071a": 13,
  "\u071b": 14,
  "\u071d": 15,
  "\u071f": 16,
  "\u0720": 18,
  "\u0721": 19,
  "\u0722": 20,
  "\u0723": 21,
  "\u0724": 21,
  "\u0725": 22,
  "\u0726": 23,
  "\u0728": 25,
  "\u0729": 26,
  "\u072a": 27,
  "\u072b": 28,
  "\u072c": 30,
};

const SOFT_MARKS = ["\u0742", "\u073c", "\u0323"];
const SOFT = { "\u0712": 3, "\u0713": 5, "\u0715": 8, "\u071f": 17, "\u072c": 31 };
const HARD_FE = { "\u0726": 24 };
const TILDE = { "\u0719": 12, "\u072b": 29 };

/** A mark that turns one of these letters into another letter; on any other letter it is silent. */
const VARIANT_ORDER_BY_MARK: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  ...Object.fromEntries(SOFT_MARKS.map((mark) => [mark, SOFT])),
  "\u0741": HARD_FE,
  "\u0307": HARD_FE,
  "\u0330": TILDE,
};

/** Superscript Olaf and every other combining sign, tatweel, and the invisible joiners. */
const SKIPPED_SIGN = /[\u0711\u0640\u200b-\u200f\p{M}]/u;
const SYRIAC_LETTER = /[\u0710-\u072f\u074d-\u074f]/;

/**
 * The letters of the whole text, or null when one of them belongs to no script lesson.
 * A mark looks back to its letter over the vowel signs, whatever order they were typed in.
 */
function readLetterOrders(text: string): number[] | null {
  const orders: number[] = [];
  let letter: string | null = null;
  for (const char of cleanSertoDisplay(text).normalize("NFC")) {
    const variants = VARIANT_ORDER_BY_MARK[char];
    if (variants) {
      if (letter && variants[letter]) orders[orders.length - 1] = variants[letter];
    } else if (!SKIPPED_SIGN.test(char)) {
      const order = BASE_LETTER_ORDER[char];
      if (!order && SYRIAC_LETTER.test(char)) return null;
      letter = order ? char : null;
      if (order) orders.push(order);
    }
  }
  return orders;
}

/** True when the learner was taught every letter. Vowel signs do not count, and no text is closed. */
export function isSertoOpen(
  text: string | null | undefined,
  learnedLetters: ReadonlySet<number>
): boolean {
  const orders = readLetterOrders(text ?? "");
  return Boolean(orders?.length) && orders!.every((order) => learnedLetters.has(order));
}

/** Joining forms reuse letters of earlier lessons, so that lesson never counts as learning them. */
const LETTER_ROUNDS = SCRIPT_ROUNDS.filter((r) => r.lessonId !== "script_04_joining_forms");

export function getLearnedLetters(
  scriptPhase: Pick<ScriptPhaseSummary, "lessons" | "isPhaseFullyPassed">
): ReadonlySet<number> {
  const passed = new Map(
    scriptPhase.lessons.map(({ lesson, passedRoundNumbers }) => [lesson.id, passedRoundNumbers])
  );
  return new Set(
    LETTER_ROUNDS.filter(
      ({ lessonId, number }) =>
        scriptPhase.isPhaseFullyPassed || passed.get(lessonId)?.includes(number)
    ).flatMap(({ orders }) => orders)
  );
}

/** What this learner may be shown and asked in Serto right now. */
export interface SertoAccess {
  track: ScriptTrack;
  goal: LearningGoal;
  isScriptExamPassed: boolean;
  /** `order_syriac` of the known letters; absent where every letter counts as known. */
  learnedLetters?: ReadonlySet<number>;
  isOpen: (serto: string | null | undefined) => boolean;
}

/** The path that teaches the script first never holds Serto back and knows no goal. */
export const FULL_SERTO_ACCESS: SertoAccess = {
  track: "first",
  goal: "speak",
  isScriptExamPassed: true,
  isOpen: () => true,
};

/** For a path with the script beside the conversations. */
export function resolveSertoAccess(
  goal: LearningGoal,
  scriptPhase: Pick<ScriptPhaseSummary, "lessons" | "isPhaseFullyPassed">
): SertoAccess {
  const learnedLetters = getLearnedLetters(scriptPhase);
  return {
    track: "beside",
    goal,
    isScriptExamPassed: scriptPhase.isPhaseFullyPassed,
    learnedLetters,
    isOpen: (serto) => isSertoOpen(serto, learnedLetters),
  };
}

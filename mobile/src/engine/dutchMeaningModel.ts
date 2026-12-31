/**
 * Decides whether two Dutch translations would read as the same answer, so quizzes never
 * offer both as options. It compares wording only: typos and synonyms are not recognised.
 */
import { normalizeLatinSentenceKey } from "./sentenceEligibility";

const PARENS_RE = /\([^)]*\)/g;
const SENSE_SPLIT_RE = /[,;/](?![^()]*\))/;
const QUESTION_RE = /\?["'”’»)\s]*$/;
const FILLER_WORDS = new Set(["de", "het", "een", "en"]);
const NEGATION_WORDS = new Set(["niet", "geen", "nooit", "niets", "niemand", "nergens"]);

/** Normalized meanings of one translation, without bracketed explanations. */
function wordSenses(translation: string): string[] {
  return translation
    .split(SENSE_SPLIT_RE)
    .map((part) => normalizeLatinSentenceKey(part.replace(PARENS_RE, " ")))
    .filter(Boolean);
}

/** True when the first meaning of either translation is also a meaning of the other. */
export function isSameWordMeaning(a: string, b: string): boolean {
  const sensesA = wordSenses(a);
  const sensesB = wordSenses(b);
  if (sensesA.length === 0 || sensesB.length === 0) return false;
  return sensesB.includes(sensesA[0]) || sensesA.includes(sensesB[0]);
}

function sentenceWords(translation: string): string[] {
  return normalizeLatinSentenceKey(translation)
    .split(" ")
    .filter((word) => word && !FILLER_WORDS.has(word));
}

const countNegations = (words: string[]) => words.filter((w) => NEGATION_WORDS.has(w)).length;

/** True when every word of `shorter` appears in `longer` in the same order. */
function isSubsequence(shorter: string[], longer: string[]): boolean {
  let matched = 0;
  for (const word of longer) {
    if (word === shorter[matched]) matched += 1;
  }
  return matched === shorter.length;
}

/**
 * True when two sentences have the same words in the same order, allowing one extra word in a
 * sentence of at least three. Questions and negations always keep sentences apart.
 */
export function isSameSentenceMeaning(a: string, b: string): boolean {
  if (QUESTION_RE.test(a) !== QUESTION_RE.test(b)) return false;
  const [shorter, longer] = [sentenceWords(a), sentenceWords(b)].sort(
    (x, y) => x.length - y.length
  );
  if (shorter.length === 0 || countNegations(shorter) !== countNegations(longer)) return false;
  const extraWords = longer.length - shorter.length;
  if (extraWords > 1 || (extraWords === 1 && shorter.length < 2)) return false;
  return isSubsequence(shorter, longer);
}

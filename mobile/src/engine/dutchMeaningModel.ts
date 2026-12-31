/**
 * Decides whether two Dutch translations would read as the same answer, so quizzes never
 * offer both as options. It compares wording only: typos and synonyms are not recognised.
 */
import { cleanComparisonText } from "./sentenceEligibility";

const PARENS_RE = /\([^)]*\)/g;
const SENSE_SPLIT_RE = /[,;/](?![^()]*\))/;
const QUESTION_RE = /\?["'”’»)\s]*$/;
const FILLER_WORDS = new Set(["de", "het", "een", "en"]);
const EXTRA_FILLER_WORDS = new Set(["goed", "anders", "verder", "alstublieft", "hoor", "nou"]);
const NEGATION_WORDS = new Set(["niet", "geen", "nooit", "niets", "niemand", "nergens"]);

/** Normalizes Dutch text while keeping apostrophe words intact and turning separators into spaces. */
function normalizeDutchText(raw: string): string {
  return cleanComparisonText(raw)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Normalized meanings of one translation, without bracketed explanations. */
function wordSenses(translation: string): string[] {
  return translation
    .split(SENSE_SPLIT_RE)
    .map((part) => normalizeDutchText(part.replace(PARENS_RE, " ")))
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
  return normalizeDutchText(translation)
    .split(" ")
    .filter((word) => word && !FILLER_WORDS.has(word));
}

const countNegations = (words: string[]) => words.filter((w) => NEGATION_WORDS.has(w)).length;

/**
 * True when two sentences have the same words in the same order, allowing one benign filler word
 * from EXTRA_FILLER_WORDS in a sentence of at least two content words. Questions and negations
 * always keep sentences apart.
 */
export function isSameSentenceMeaning(a: string, b: string): boolean {
  if (QUESTION_RE.test(a) !== QUESTION_RE.test(b)) return false;
  const [shorter, longer] = [sentenceWords(a), sentenceWords(b)].sort(
    (x, y) => x.length - y.length
  );
  if (shorter.length === 0 || countNegations(shorter) !== countNegations(longer)) return false;
  const extraWords = longer.length - shorter.length;
  if (extraWords === 0) {
    return shorter.every((word, idx) => word === longer[idx]);
  }
  if (extraWords !== 1 || shorter.length < 2) return false;
  return longer.some(
    (word, idx) =>
      EXTRA_FILLER_WORDS.has(word) &&
      shorter.every((sWord, sIdx) => sWord === longer[sIdx < idx ? sIdx : sIdx + 1])
  );
}

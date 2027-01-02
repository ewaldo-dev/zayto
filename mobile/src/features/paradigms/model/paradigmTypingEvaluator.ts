import type { ParadigmFormEntry } from "../../../core/db/repositories/ParadigmRepository";
import {
  cleanSertoDisplay,
  getTypingDisplay,
  levenshteinDistance,
} from "../../../engine/suraytLinguistics";

export type ParadigmTypingVerdict = "exact" | "almost" | "wrong_person" | "wrong_spelling";

export interface ParadigmEvaluationResult {
  verdict: ParadigmTypingVerdict;
  isCorrect: boolean;
  expectedDisplay: string;
  matchedOtherForm: ParadigmFormEntry | null;
  matchedOtherTense: "present" | "past" | null;
}

export interface ParadigmSiblingContext {
  siblingTense: "present" | "past";
  siblingForms: readonly ParadigmFormEntry[];
}

/**
 * Normalizes NFC Latin text while preserving Surayt diacritics (case/whitespace/punctuation only).
 */
function normalizeNfcStrict(raw: string): string {
  return raw
    .normalize("NFC")
    .toLowerCase()
    .trim()
    .replace(/[ʻ'’`´.,?!:;()\-]/g, "")
    .replace(/\s+/g, " ");
}

/**
 * Normalizes Latin Surayt input for diacritic-tolerant comparison.
 */
export function normalizeParadigmTypingInput(raw: string): string {
  return normalizeNfcStrict(raw)
    .replace(/š/g, "s")
    .replace(/č/g, "c")
    .replace(/ġ/g, "g")
    .replace(/ḥ/g, "h")
    .replace(/ṭ/g, "t")
    .replace(/ṣ/g, "s")
    .replace(/ḏ/g, "d")
    .replace(/ṯ/g, "t")
    .replace(/ž/g, "z")
    .replace(/ë/g, "e");
}

function normalizeSertoStrict(raw: string): string {
  return cleanSertoDisplay(raw).normalize("NFC").replace(/[\u2009\u200B\s]+/g, "");
}

interface CandidateEntry {
  form: ParadigmFormEntry;
  tense: "present" | "past" | null;
  nfc: string;
  norm: string;
}

function collectOtherCandidates(
  target: ParadigmFormEntry,
  paradigmForms: readonly ParadigmFormEntry[],
  sibling?: ParadigmSiblingContext
): CandidateEntry[] {
  const targetNfc = normalizeNfcStrict(target.suraytLat);
  const others: CandidateEntry[] = [];

  for (const form of paradigmForms) {
    if (form.person === target.person) continue;
    const nfc = normalizeNfcStrict(form.suraytLat);
    if (!nfc || nfc === targetNfc) continue;
    others.push({
      form,
      tense: null,
      nfc,
      norm: normalizeParadigmTypingInput(form.suraytLat),
    });
  }

  if (sibling) {
    for (const form of sibling.siblingForms) {
      const nfc = normalizeNfcStrict(form.suraytLat);
      // Identical cross-tense forms (e.g. hwy_I hawyono/hawyat/hawyo) never conflict with target.
      if (!nfc || nfc === targetNfc) continue;
      others.push({
        form,
        tense: sibling.siblingTense,
        nfc,
        norm: normalizeParadigmTypingInput(form.suraytLat),
      });
    }
  }

  return others;
}

/**
 * Evaluates typed Latin input for a paradigm form.
 * Checks NFC-exact first, rejects ambiguous bare-ASCII diacritic collisions, and checks all other
 * forms in the paradigm (plus optional sibling tense) before allowing a 1-char typo (`almost`).
 */
export function evaluateParadigmTyping(
  userInput: string,
  target: ParadigmFormEntry,
  paradigmForms: readonly ParadigmFormEntry[],
  sibling?: ParadigmSiblingContext
): ParadigmEvaluationResult {
  const expectedDisplay = getTypingDisplay(target.suraytLat);
  const userNfc = normalizeNfcStrict(userInput);
  const userNorm = normalizeParadigmTypingInput(userInput);

  if (!userNorm) {
    return {
      verdict: "wrong_spelling",
      isCorrect: false,
      expectedDisplay,
      matchedOtherForm: null,
      matchedOtherTense: null,
    };
  }

  const targetNfc = normalizeNfcStrict(target.suraytLat);
  const targetNorm = normalizeParadigmTypingInput(target.suraytLat);

  // 1. Exact NFC match (with diacritics) always wins immediately.
  if (userNfc === targetNfc) {
    return {
      verdict: "exact",
      isCorrect: true,
      expectedDisplay,
      matchedOtherForm: null,
      matchedOtherTense: null,
    };
  }

  const others = collectOtherCandidates(target, paradigmForms, sibling);

  // 2. Check if another distinct form in the SAME paradigm shares the same bare-ASCII string.
  const hasSameParadigmDiacriticCollision = others.some(
    (other) => other.tense === null && other.norm === targetNorm
  );
  if (userNorm === targetNorm) {
    if (hasSameParadigmDiacriticCollision) {
      return {
        verdict: "wrong_spelling",
        isCorrect: false,
        expectedDisplay,
        matchedOtherForm: null,
        matchedOtherTense: null,
      };
    }
    return {
      verdict: "exact",
      isCorrect: true,
      expectedDisplay,
      matchedOtherForm: null,
      matchedOtherTense: null,
    };
  }

  // 3. Compare against all other forms (same paradigm first, then sibling tense).
  const targetDist = levenshteinDistance(userNorm, targetNorm);
  let bestOther: CandidateEntry | null = null;
  let bestOtherDist = Infinity;

  for (const other of others) {
    const dist = levenshteinDistance(userNorm, other.norm);
    const isCloser = dist < bestOtherDist;
    const isSameDistPreferSameParadigm =
      dist === bestOtherDist && bestOther !== null && bestOther.tense !== null && other.tense === null;
    if (isCloser || isSameDistPreferSameParadigm) {
      bestOtherDist = dist;
      bestOther = other;
    }
  }

  const matchedOtherClosely =
    bestOther !== null &&
    (bestOtherDist === 0 ||
      (bestOtherDist === 1 && bestOther.norm.length >= 4 && bestOtherDist <= targetDist));

  if (matchedOtherClosely && bestOther) {
    return {
      verdict: "wrong_person",
      isCorrect: false,
      expectedDisplay,
      matchedOtherForm: bestOther.form,
      matchedOtherTense: bestOther.tense,
    };
  }

  // 4. Safe 1-char typo only when no other form is at distance <= 1 and word length >= 4.
  if (targetDist === 1 && targetNorm.length >= 4 && bestOtherDist >= 2) {
    return {
      verdict: "almost",
      isCorrect: true,
      expectedDisplay,
      matchedOtherForm: null,
      matchedOtherTense: null,
    };
  }

  return {
    verdict: "wrong_spelling",
    isCorrect: false,
    expectedDisplay,
    matchedOtherForm: null,
    matchedOtherTense: null,
  };
}

/**
 * Evaluates a Serto tile-builder answer against the target form and all sibling forms,
 * distinguishing `wrong_person` (built another valid form) from `wrong_spelling`.
 */
export function evaluateParadigmSertoTiles(
  builtSerto: string,
  target: ParadigmFormEntry,
  paradigmForms: readonly ParadigmFormEntry[],
  sibling?: ParadigmSiblingContext
): ParadigmEvaluationResult {
  const expectedDisplay = cleanSertoDisplay(target.suraytSerto);
  const userSerto = normalizeSertoStrict(builtSerto);
  const targetSerto = normalizeSertoStrict(target.suraytSerto);

  if (!userSerto) {
    return {
      verdict: "wrong_spelling",
      isCorrect: false,
      expectedDisplay,
      matchedOtherForm: null,
      matchedOtherTense: null,
    };
  }

  if (userSerto === targetSerto) {
    return {
      verdict: "exact",
      isCorrect: true,
      expectedDisplay,
      matchedOtherForm: null,
      matchedOtherTense: null,
    };
  }

  for (const form of paradigmForms) {
    if (form.person === target.person) continue;
    if (normalizeSertoStrict(form.suraytSerto) === userSerto) {
      return {
        verdict: "wrong_person",
        isCorrect: false,
        expectedDisplay,
        matchedOtherForm: form,
        matchedOtherTense: null,
      };
    }
  }

  if (sibling) {
    for (const form of sibling.siblingForms) {
      const siblingSerto = normalizeSertoStrict(form.suraytSerto);
      if (siblingSerto === targetSerto) continue;
      if (siblingSerto === userSerto) {
        return {
          verdict: "wrong_person",
          isCorrect: false,
          expectedDisplay,
          matchedOtherForm: form,
          matchedOtherTense: sibling.siblingTense,
        };
      }
    }
  }

  return {
    verdict: "wrong_spelling",
    isCorrect: false,
    expectedDisplay,
    matchedOtherForm: null,
    matchedOtherTense: null,
  };
}

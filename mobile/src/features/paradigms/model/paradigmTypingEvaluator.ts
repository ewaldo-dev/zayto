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

const DIGRAPHS: Readonly<Record<string, string>> = {
  š: "sh",
  ž: "zh",
  č: "ch",
  ġ: "gh",
  ḏ: "dh",
  ṯ: "th",
};

/**
 * Every spelling a phone keyboard can give for a form: per letter with a digraph either the bare
 * letter or the digraph. It starts from the form, so `ch` is only ever č and never c with h.
 * The first one is the bare spelling.
 */
function listTypedSpellings(latin: string): string[] {
  let spellings = [""];
  for (const letter of normalizeNfcStrict(latin)) {
    const bare = normalizeParadigmTypingInput(letter) || letter;
    const digraph = DIGRAPHS[letter];
    spellings = [
      ...spellings.map((start) => start + bare),
      ...(digraph ? spellings.map((start) => start + digraph) : []),
    ];
  }
  return spellings;
}

function distanceToClosest(typed: string, spellings: readonly string[]): number {
  return Math.min(...spellings.map((spelling) => levenshteinDistance(typed, spelling)));
}

function normalizeSertoStrict(raw: string): string {
  return cleanSertoDisplay(raw)
    .normalize("NFC")
    .replace(/[\u2009\u200B\s]+/g, "");
}

interface CandidateEntry {
  form: ParadigmFormEntry;
  tense: "present" | "past" | null;
  spellings: string[];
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
      spellings: listTypedSpellings(form.suraytLat),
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
        spellings: listTypedSpellings(form.suraytLat),
      });
    }
  }

  return others;
}

/**
 * Evaluates typed Latin input for a paradigm form.
 * Checks NFC-exact first, rejects ambiguous bare-ASCII diacritic collisions, accepts digraphs
 * (`sh` for š) as right but `almost`, so the official spelling shows, and checks all other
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
  const targetSpellings = listTypedSpellings(target.suraytLat);
  const [targetBare] = targetSpellings;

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

  // 2. A keyboard spelling of the target counts, unless another form in the SAME paradigm has it too.
  if (targetSpellings.includes(userNorm)) {
    if (others.some((other) => other.tense === null && other.spellings.includes(userNorm))) {
      return {
        verdict: "wrong_spelling",
        isCorrect: false,
        expectedDisplay,
        matchedOtherForm: null,
        matchedOtherTense: null,
      };
    }
    return {
      verdict: userNorm === targetBare ? "exact" : "almost",
      isCorrect: true,
      expectedDisplay,
      matchedOtherForm: null,
      matchedOtherTense: null,
    };
  }

  // 3. Compare against all other forms (same paradigm first, then sibling tense).
  const targetDist = distanceToClosest(userNorm, targetSpellings);
  let bestOther: CandidateEntry | null = null;
  let bestOtherDist = Infinity;

  for (const other of others) {
    const dist = distanceToClosest(userNorm, other.spellings);
    const isCloser = dist < bestOtherDist;
    const isSameDistPreferSameParadigm =
      dist === bestOtherDist &&
      bestOther !== null &&
      bestOther.tense !== null &&
      other.tense === null;
    if (isCloser || isSameDistPreferSameParadigm) {
      bestOtherDist = dist;
      bestOther = other;
    }
  }

  const matchedOtherClosely =
    bestOther !== null &&
    (bestOtherDist === 0 ||
      (bestOtherDist === 1 && bestOther.spellings[0].length >= 4 && bestOtherDist <= targetDist));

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
  if (targetDist === 1 && targetBare.length >= 4 && bestOtherDist >= 2) {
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

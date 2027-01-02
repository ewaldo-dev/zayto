export type LetterAlignmentOp =
  | { type: "keep"; from: string; to: string }
  | { type: "change"; from: string; to: string }
  | { type: "add"; to: string }
  | { type: "remove"; from: string };

const LATIN_VOWELS = new Set(["a", "e", "ë", "i", "o", "u"]);
const LATIN_GLIDES = new Set(["w", "y"]);
const COMBINING_MARK_RE = /\p{M}/u;

export function isLatinVowel(letter: string): boolean {
  return LATIN_VOWELS.has(letter.toLowerCase());
}

/** Splits Latin Surayt into letters, keeping any combining mark on its base letter. */
export function splitLatinLetters(latin: string): string[] {
  const letters: string[] = [];
  for (const ch of Array.from(latin.normalize("NFC"))) {
    if (COMBINING_MARK_RE.test(ch) && letters.length > 0) {
      letters[letters.length - 1] += ch;
    } else {
      letters.push(ch);
    }
  }
  return letters;
}

function latinSubstitutionCost(from: string, to: string): number {
  if (from === to) return 0;
  const fromVowel = isLatinVowel(from);
  const toVowel = isLatinVowel(to);
  if (fromVowel && toVowel) return 1;
  if ((fromVowel && LATIN_GLIDES.has(to)) || (toVowel && LATIN_GLIDES.has(from))) return 1.2;
  return fromVowel !== toVowel ? Infinity : 1.6;
}

function latinGapCost(letter: string): number {
  return isLatinVowel(letter) ? 1 : 1.2;
}

/** A Serto letter stays the same letter when only its vowel sign changes. */
function sertoSubstitutionCost(from: string, to: string): number {
  if (from === to) return 0;
  return from.codePointAt(0) === to.codePointAt(0) ? 0.5 : Infinity;
}

function align(
  from: readonly string[],
  to: readonly string[],
  substitutionCost: (from: string, to: string) => number,
  gapCost: (letter: string) => number
): LetterAlignmentOp[] {
  const cost = Array.from({ length: from.length + 1 }, () =>
    new Array<number>(to.length + 1).fill(0)
  );
  for (let i = from.length; i >= 0; i -= 1) {
    for (let j = to.length; j >= 0; j -= 1) {
      if (i === from.length && j === to.length) continue;
      const remove = i < from.length ? cost[i + 1][j] + gapCost(from[i]) : Infinity;
      const add = j < to.length ? cost[i][j + 1] + gapCost(to[j]) : Infinity;
      const match =
        i < from.length && j < to.length
          ? cost[i + 1][j + 1] + substitutionCost(from[i], to[j])
          : Infinity;
      cost[i][j] = Math.min(match, remove, add);
    }
  }

  const ops: LetterAlignmentOp[] = [];
  let i = 0;
  let j = 0;
  while (i < from.length || j < to.length) {
    const best = cost[i][j];
    if (
      i < from.length &&
      j < to.length &&
      best === cost[i + 1][j + 1] + substitutionCost(from[i], to[j])
    ) {
      ops.push({ type: from[i] === to[j] ? "keep" : "change", from: from[i], to: to[j] });
      i += 1;
      j += 1;
    } else if (i < from.length && best === cost[i + 1][j] + gapCost(from[i])) {
      ops.push({ type: "remove", from: from[i] });
      i += 1;
    } else {
      ops.push({ type: "add", to: to[j] });
      j += 1;
    }
  }
  return ops;
}

/** Aligns Latin letters so the root consonants stay in place and only vowels move or change. */
export function alignLatinLetters(
  from: readonly string[],
  to: readonly string[]
): LetterAlignmentOp[] {
  return align(from, to, latinSubstitutionCost, latinGapCost);
}

export function alignSertoLetters(
  from: readonly string[],
  to: readonly string[]
): LetterAlignmentOp[] {
  return align(from, to, sertoSubstitutionCost, () => 1);
}


import { WordRow } from "../db/schema";
import { cleanSertoDisplay } from "../theme/typography";
import { isSameWordMeaning } from "./dutchMeaningModel";

export { cleanSertoDisplay };

/**
 * Splits a Western Syriac (Serto) word into Unicode grapheme clusters
 * (base letter \u0710-\u072F + following Zow'e vowels/diacritics \u0730-\u074A).
 * Returns clusters in logical (RTL typing) order.
 */
export function splitSertoGraphemes(serto: string): string[] {
  const cleaned = cleanSertoDisplay(serto);
  if (!cleaned) return [];
  // Keep only the primary headword when commas/slashes are present
  const clean = cleaned.split(/[,،/]/)[0].trim();
  const clusters: string[] = [];
  const chars = Array.from(clean);

  for (const ch of chars) {
    const code = ch.codePointAt(0) ?? 0;
    // Skip whitespace and punctuation
    if (/\s/.test(ch) || /[.,;:!?()[\]{}"'«»\-–\u2014]/.test(ch)) {
      continue;
    }
    const isCombining =
      (code >= 0x0730 && code <= 0x074a) || (code >= 0x0300 && code <= 0x036f) || code === 0x0711;

    if (isCombining && clusters.length > 0) {
      clusters[clusters.length - 1] += ch;
    } else if (code >= 0x0710 && code <= 0x072f) {
      clusters.push(ch);
    }
  }
  return clusters;
}

export type SertoContextualForm = "isolated" | "initial" | "medial" | "final";

// Syriac letters that only join to the right (never to the following letter on the left)
export const SYRIAC_RIGHT_JOIN_ONLY = new Set([
  0x0710, // Alaph ܐ
  0x0715, // Dalath ܕ
  0x0717, // He ܗ
  0x0718, // Waw ܘ
  0x0719, // Zain ܙ
  0x0728, // Sadhe ܨ
  0x072a, // Rish ܪ
  0x072c, // Taw ܬ
]);

export const ZWJ = "\u200D";

export function canSertoJoinLeft(grapheme: string): boolean {
  const baseCode = grapheme.codePointAt(0) ?? 0;
  return baseCode >= 0x0710 && baseCode <= 0x072f && !SYRIAC_RIGHT_JOIN_ONLY.has(baseCode);
}

/**
 * Resolves the contextual joining form of a Serto grapheme within a grapheme sequence.
 */
export function resolveSertoContextualForm(
  graphemes: readonly string[],
  index: number
): SertoContextualForm {
  const current = graphemes[index];
  if (!current) return "isolated";

  const joinsFromRight = index > 0 && canSertoJoinLeft(graphemes[index - 1]);
  const joinsToLeft = index < graphemes.length - 1 && canSertoJoinLeft(current);

  if (joinsFromRight && joinsToLeft) return "medial";
  if (joinsFromRight) return "final";
  if (joinsToLeft) return "initial";
  return "isolated";
}

/**
 * Formats a single Serto letter tile in its true contextual form (initial/medial/final)
 * via Unicode Zero-Width Joiner (\u200D), respecting right-join-only letters.
 */
export function formatContextualSertoTile(graphemes: readonly string[], index: number): string {
  const current = graphemes[index];
  if (!current) return "";

  const joinsFromRight = index > 0 && canSertoJoinLeft(graphemes[index - 1]);
  const joinsToLeft = index < graphemes.length - 1 && canSertoJoinLeft(current);

  return `${joinsFromRight ? ZWJ : ""}${current}${joinsToLeft ? ZWJ : ""}`;
}

export interface SertoTileChunk {
  raw: string;
  display: string;
}

/**
 * Builds legible Serto tiles:
 * - Short words (2-4 letters): individual contextual letter tiles.
 * - Longer words (5+ letters): grouped into connected 2-3 letter syllable chunks
 *   to avoid tiny dot-like isolated letters and keep multi-row grids compact.
 * `isGrouped` forces one of both, for extra tiles that must match the size of another word's tiles.
 */
export function buildSertoTileChunks(serto: string, isGrouped?: boolean): SertoTileChunk[] {
  const graphemes = splitSertoGraphemes(serto);
  if (graphemes.length === 0) return [];

  if (!(isGrouped ?? graphemes.length > 4)) {
    return graphemes.map((raw, idx) => ({
      raw,
      display: formatContextualSertoTile(graphemes, idx),
    }));
  }

  const chunks: SertoTileChunk[] = [];
  let i = 0;
  while (i < graphemes.length) {
    // Avoid a lone 1-letter tail at the end by grouping the last 3 together:
    // 5 -> 2+3; 6 -> 2+2+2; 7 -> 2+2+3; 8 -> 2+2+2+2
    const remaining = graphemes.length - i;
    const take = remaining === 3 ? 3 : Math.min(2, remaining);
    const slice = graphemes.slice(i, i + take);
    const raw = slice.join("");

    const joinsFromRight = i > 0 && canSertoJoinLeft(graphemes[i - 1]);
    const joinsToLeft = i + take < graphemes.length && canSertoJoinLeft(slice[slice.length - 1]);
    const display = `${joinsFromRight ? ZWJ : ""}${raw}${joinsToLeft ? ZWJ : ""}`;

    chunks.push({ raw, display });
    i += take;
  }

  return chunks;
}

/**
 * Strips raw dictionary annotations such as (m.), (f.), (pl.), (v.), (L.3) from Latin display.
 */
export function cleanLatinDisplay(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/\s*\((?:m\.|f\.|v\.|pl\.|sg\.|L\.\d+|m\.\/f\.)\)/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Normalizes Latin Surayt input for diacritic-tolerant comparison.
 */
function normalizeForTypingCheck(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[ʻ'’`´.,?!:;()\-]/g, "")
    .replace(/š/g, "s")
    .replace(/č/g, "c")
    .replace(/ġ/g, "g")
    .replace(/ḥ/g, "h")
    .replace(/ṭ/g, "t")
    .replace(/ṣ/g, "s")
    .replace(/ḏ/g, "d")
    .replace(/ṯ/g, "t")
    .replace(/ž/g, "z")
    .replace(/ë/g, "e")
    .replace(/\s+/g, " ");
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export type TypingVerdict = "exact" | "almost" | "wrong";

export interface PhoneticTypingResult {
  verdict: TypingVerdict;
  isCorrect: boolean;
  expectedDisplay: string;
}

const TYPING_PARENS_RE = /\s*\([^)]*\)/g;
const TYPING_LEADING_GENDER_RE = /^(?:v|m|f|pl|sg)\.\s*/i;
const TYPING_GENDER_MARKER_RE = /^(?:v|m|f|pl|sg)\.?$/i;

function stripTypingAnnotations(raw: string): string {
  return raw.replace(TYPING_PARENS_RE, " ").replace(/\s+/g, " ").trim();
}

/** The spelling shown as the expected answer of a typing question. */
export function getTypingDisplay(suraytLat: string): string {
  return stripTypingAnnotations(suraytLat) || suraytLat;
}

/**
 * Evaluates phonetic Latin input against both suraytLat and all variants in suraytLatSearch
 * (e.g., 'slomo' and 'shlomo' for 'šlomo'). 1 typo on words >= 4 chars counts as 'almost' (correct).
 */
export function evaluatePhoneticTyping(userInput: string, target: WordRow): PhoneticTypingResult {
  const cleanUser = normalizeForTypingCheck(userInput);
  const cleanedLat = stripTypingAnnotations(target.suraytLat);
  const expectedDisplay = getTypingDisplay(target.suraytLat);

  if (!cleanUser) {
    return { verdict: "wrong", isCorrect: false, expectedDisplay };
  }

  // Collect all valid variants (e.g., "slomo", "shlomo", and gendered forms without markers)
  const rawCandidates = new Set<string>();
  const addSegments = (text: string) => {
    if (!text) return;
    rawCandidates.add(text);
    for (const seg of text.split(/[,;/]/)) {
      const stripped = seg.trim().replace(TYPING_LEADING_GENDER_RE, "").trim();
      if (stripped) rawCandidates.add(stripped);
    }
  };

  addSegments(cleanedLat);
  if (target.suraytLatSearch) {
    const cleanedSearch = stripTypingAnnotations(target.suraytLatSearch);
    addSegments(cleanedSearch);
    for (const part of cleanedSearch.split(/\s+/)) {
      const trimmed = part.trim();
      if (trimmed && !TYPING_GENDER_MARKER_RE.test(trimmed)) {
        rawCandidates.add(trimmed);
      }
    }
  }

  let bestDist = Infinity;
  let bestLen = 1;
  for (const cand of rawCandidates) {
    const cleanCand = normalizeForTypingCheck(cand);
    if (!cleanCand) continue;
    const dist = levenshteinDistance(cleanUser, cleanCand);
    if (dist < bestDist) {
      bestDist = dist;
      bestLen = cleanCand.length;
    }
  }

  if (bestDist === 0) {
    return { verdict: "exact", isCorrect: true, expectedDisplay };
  }
  if (bestDist === 1 && bestLen >= 4) {
    return { verdict: "almost", isCorrect: true, expectedDisplay };
  }
  return { verdict: "wrong", isCorrect: false, expectedDisplay };
}

/**
 * Extracts a simplified consonant skeleton for phonological similarity (minimal pairs).
 */
function consonantSkeleton(text: string): string {
  return normalizeForTypingCheck(text)
    .replace(/[aeiouy\s]/g, "")
    .replace(/q/g, "k")
    .replace(/x/g, "h");
}

/**
 * Selects phonologically similar distractors for audio-only questions (minimal pairs / shared sounds).
 */
export function pickPhonologicalDistractors(
  target: WordRow,
  pool: WordRow[],
  count = 3
): WordRow[] {
  const targetSkel = consonantSkeleton(target.suraytLat);
  const targetLat = target.suraytLat.trim().toLowerCase();

  const seenLat = new Set<string>([targetLat]);

  const scored: { word: WordRow; score: number }[] = [];

  for (const cand of pool) {
    if (cand.id === target.id) continue;
    const latKey = cand.suraytLat.trim().toLowerCase();
    if (!cand.translationNl.trim() || !latKey || seenLat.has(latKey)) continue;
    if (isSameWordMeaning(target.translationNl, cand.translationNl)) continue;

    const candSkel = consonantSkeleton(cand.suraytLat);
    let score = 0;

    // Bonus for shared initial or final consonant
    if (targetSkel[0] && targetSkel[0] === candSkel[0]) score += 3;
    if (
      targetSkel.length > 1 &&
      targetSkel[targetSkel.length - 1] === candSkel[candSkel.length - 1]
    ) {
      score += 2;
    }
    // Bonus for small Levenshtein distance in consonant skeleton
    const skelDist = levenshteinDistance(targetSkel, candSkel);
    score += Math.max(0, 5 - skelDist);
    // Bonus for similar word length
    const lenDiff = Math.abs(target.suraytLat.length - cand.suraytLat.length);
    score += Math.max(0, 3 - lenDiff);
    // Small random jitter so the exact same 3 distractors do not always appear
    score += Math.random() * 1.5;

    scored.push({ word: cand, score });
  }

  scored.sort((a, b) => b.score - a.score);

  const chosen: WordRow[] = [];
  for (const entry of scored) {
    const latKey = entry.word.suraytLat.trim().toLowerCase();
    if (seenLat.has(latKey)) continue;
    if (chosen.some((w) => isSameWordMeaning(w.translationNl, entry.word.translationNl))) continue;
    seenLat.add(latKey);
    chosen.push(entry.word);
    if (chosen.length === count) break;
  }

  return chosen;
}

import { SentenceRow, WordRow } from "../db/schema";
import { shuffle } from "../core/utils/arrayUtils";
import { normalizeTokenForOverlap } from "./dialogueSelector";

import { cleanSertoDisplay } from "./suraytLinguistics";

const MIN_SENTENCE_BUILD_CHUNKS = 3;
const MAX_SENTENCE_BUILD_CHUNKS = 7;

export interface SentenceBuildChip {
  id: string;
  serto: string;
  latin: string;
  isDistractor: boolean;
}

export interface SentenceBuildPayload {
  targetChunks: SentenceBuildChip[];
  bankChips: SentenceBuildChip[];
  expectedLatinNorm: string;
  expectedSertoNorm: string;
}

interface RawPrecomputedChunk {
  serto: string;
  latin: string;
}

const TRAILING_PUNCT_RE = /[.,?!:;"'()[\]«»“”‘’،؟؛\u2014–-]+$/g;
const LEADING_PUNCT_RE = /^[.,?!:;"'()[\]«»“”‘’،؟؛\u2014–-]+/g;
const PARENS_RE = /\([^)]*\)/;
const UPPERCASE_START_RE = /^[A-ZŠṢṬḤǦČÄÖÜ]/;

function stripEdgePunct(raw: string): string {
  return raw.trim().replace(LEADING_PUNCT_RE, "").replace(TRAILING_PUNCT_RE, "").trim();
}

function normalizeSentenceComparison(chunks: readonly string[]): string {
  return chunks
    .map((c) => c.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .join(" ");
}

/**
 * Parses Python-precomputed `sentences.build_chunks_json` into validated 3-7 chunks.
 * Returns null if missing, malformed, or outside 3..7 chunks.
 */
export function parsePrecomputedBuildChunks(
  buildChunksJson: string | null | undefined
): RawPrecomputedChunk[] | null {
  if (!buildChunksJson) return null;
  try {
    const parsed: unknown = JSON.parse(buildChunksJson);
    if (!Array.isArray(parsed)) return null;
    if (parsed.length < MIN_SENTENCE_BUILD_CHUNKS || parsed.length > MAX_SENTENCE_BUILD_CHUNKS) {
      return null;
    }
    const chunks: RawPrecomputedChunk[] = [];
    for (const item of parsed) {
      if (
        !item ||
        typeof item !== "object" ||
        typeof (item as Record<string, unknown>).serto !== "string" ||
        typeof (item as Record<string, unknown>).latin !== "string"
      ) {
        return null;
      }
      const serto = ((item as Record<string, unknown>).serto as string).trim();
      const latin = ((item as Record<string, unknown>).latin as string).trim();
      if (!serto || !latin) return null;
      chunks.push({ serto, latin });
    }
    return chunks;
  } catch {
    return null;
  }
}

/**
 * Builds a Block D2 (`sentence_build`) exercise payload from Python-precomputed
 * `build_chunks_json` plus 1-2 distractor chips drawn strictly from known words
 * (`knownDistractorWords`).
 *
 * Distractor hygiene (zero regex/proper-noun duplication in TS):
 * - Excludes priority_tier = 3, empty Serto, multi-word phrases, slash variants,
 *   parenthetical annotations, and words starting with an uppercase Latin letter.
 * - Excludes any word whose normalized token appears inside ANY target chunk
 *   (e.g. never offers `bayto` when `d bayto` is a target chunk).
 */
export function buildSentenceBuildExercise(
  sentence: Pick<SentenceRow, "id" | "buildChunksJson">,
  knownDistractorWords: readonly WordRow[] = [],
  maxDistractors = 2
): SentenceBuildPayload | null {
  const rawChunks = parsePrecomputedBuildChunks(sentence.buildChunksJson);
  if (!rawChunks) return null;

  const targetChunks: SentenceBuildChip[] = rawChunks.map((chunk, idx) => ({
    id: `${sentence.id}_c_${idx}`,
    serto: chunk.serto,
    latin: chunk.latin,
    isDistractor: false,
  }));

  // Collect every normalized sub-token present anywhere in the target sentence chunks.
  const usedSubTokens = new Set<string>();
  const usedSerto = new Set<string>();
  for (const chunk of targetChunks) {
    usedSerto.add(chunk.serto);
    for (const part of chunk.latin.split(/\s+/)) {
      const norm = normalizeTokenForOverlap(part);
      if (norm.length >= 2) {
        usedSubTokens.add(norm);
      }
    }
  }

  // Pick 1-2 clean single-word distractors from known words (fewer distractors for 6-7 chunk sentences).
  const distractorTarget = targetChunks.length >= 6 ? Math.min(1, maxDistractors) : maxDistractors;
  const distractors: SentenceBuildChip[] = [];
  const seenDistractorNorm = new Set<string>();

  for (const word of shuffle([...knownDistractorWords])) {
    if (distractors.length >= distractorTarget) break;
    if (word.priorityTier === 3) continue;
    const rawLat = word.suraytLat.trim();
    const rawSerto = cleanSertoDisplay(word.suraytSerto.trim());
    if (!rawLat || !rawSerto) continue;
    if (PARENS_RE.test(rawLat) || rawLat.includes("/") || rawLat.includes(",")) continue;
    if (PARENS_RE.test(word.suraytSerto)) continue;

    const latClean = stripEdgePunct(rawLat);
    const sertoClean = stripEdgePunct(rawSerto);
    if (!latClean || !sertoClean) continue;
    if (UPPERCASE_START_RE.test(latClean.replace(/^[ʾʿ]+/, ""))) continue;
    // Only single-word distractors
    if (latClean.includes(" ") || sertoClean.includes(" ")) continue;

    const norm = normalizeTokenForOverlap(latClean);
    if (norm.length < 2) continue;
    if (usedSubTokens.has(norm) || seenDistractorNorm.has(norm) || usedSerto.has(sertoClean)) {
      continue;
    }

    seenDistractorNorm.add(norm);
    usedSerto.add(sertoClean);
    distractors.push({
      id: `${sentence.id}_d_${distractors.length}_${word.id}`,
      serto: sertoClean,
      latin: latClean,
      isDistractor: true,
    });
  }

  return {
    targetChunks,
    bankChips: shuffle([...targetChunks, ...distractors]),
    expectedLatinNorm: normalizeSentenceComparison(targetChunks.map((c) => c.latin.toLowerCase())),
    expectedSertoNorm: normalizeSentenceComparison(targetChunks.map((c) => c.serto)),
  };
}

/**
 * Evaluates an assembled chip sequence against the expected target sentence.
 * Compares normalized text rather than chip IDs so sentences with repeated identical words
 * accept either identical chip instance.
 */
export function evaluateSentenceBuildAnswer(
  pickedChips: readonly SentenceBuildChip[],
  payload: SentenceBuildPayload
): boolean {
  if (pickedChips.length !== payload.targetChunks.length) return false;
  const pickedLatin = normalizeSentenceComparison(pickedChips.map((c) => c.latin.toLowerCase()));
  const pickedSerto = normalizeSentenceComparison(pickedChips.map((c) => c.serto));
  return pickedLatin === payload.expectedLatinNorm && pickedSerto === payload.expectedSertoNorm;
}

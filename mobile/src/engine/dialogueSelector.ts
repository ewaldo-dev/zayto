import { SentenceRow } from "../db/schema";
import { shuffle } from "../core/utils/arrayUtils";
import {
  cleanComparisonText,
  filterEligibleDialogueSentences,
  normalizeAudioFilenameKey,
  normalizeLatinSentenceKey,
} from "./sentenceEligibility";

export const MIN_DIALOGUE_WORDS = 2;
export const MAX_DIALOGUE_WORDS = 10;
export const MIN_UNIQUE_MATCHES = 2;
export const MIN_COVERAGE_RATIO = 1.0;
export const MAX_DISTRACTOR_WORD_DELTA = 3;

export interface SentenceSrsSummary {
  status: string;
  repetitions: number;
  lapses: number;
  correctStreak: number;
  intervalDays: number;
}

export interface SentenceWordLink {
  tokenNorm: string;
  wordId: string | null;
  isCore: boolean;
}

export interface DialogueSelectionOptions {
  knownWordIds?: readonly string[];
  batchWordIds?: readonly string[];
  batchWordKeys?: readonly string[];
  sentenceWordLinks?: Readonly<Record<string, readonly SentenceWordLink[]>>;
  sentenceStates?: Readonly<Record<string, SentenceSrsSummary>>;
  fallbackCandidates?: readonly SentenceRow[];
  /** Skip redundant eligibility/dedup passes when caller already filtered inputs. */
  alreadyFiltered?: boolean;
}

export interface DialogueSelectionResult {
  sentence: SentenceRow;
  isFallback: boolean;
}

export interface DialogueOptionItem {
  id: string;
  wordId: string;
  labelPrimary: string;
  isCorrect: boolean;
}

/**
 * Normalizes a word or sentence token for vocabulary overlap checks.
 * Strips invisible formatting characters, NFD diacritics, and punctuation.
 */
export function normalizeTokenForOverlap(raw: string): string {
  return cleanComparisonText(raw)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Counts whitespace-separated spoken words in the Latin Surayt sentence
 * (including 1-letter particles like u, i, w, b, d, l).
 */
export function countRawSpokenWords(sentence: Pick<SentenceRow, "suraytLat">): number {
  const cleaned = cleanComparisonText(sentence.suraytLat);
  if (!cleaned) return 0;
  return cleaned.split(" ").filter((part) => normalizeTokenForOverlap(part).length > 0).length;
}

/**
 * Extracts normalized content tokens (length >= 2) from wordTokensJson,
 * falling back to raw Latin tokenization when JSON is missing or invalid.
 */
export function extractSentenceTokens(
  sentence: Pick<SentenceRow, "wordTokensJson" | "suraytLat">
): string[] {
  try {
    const parsed: unknown = JSON.parse(sentence.wordTokensJson);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const tokens = parsed
        .map((t) => normalizeTokenForOverlap(String(t)))
        .filter((t) => t.length >= 2);
      if (tokens.length > 0) return tokens;
    }
  } catch {
    // Fall back to raw Latin text tokenization
  }
  return cleanComparisonText(sentence.suraytLat)
    .split(/[\s,.?!:;()/-]+/)
    .map(normalizeTokenForOverlap)
    .filter((t) => t.length >= 2);
}

/**
 * Returns true when a sentence fits the learner-friendly length bounds on BOTH
 * raw spoken Latin word count and extracted token count (2 to 10 words).
 */
export function isSentenceShortEnough(
  sentence: Pick<SentenceRow, "wordTokensJson" | "suraytLat">
): boolean {
  const rawCount = countRawSpokenWords(sentence);
  if (rawCount < MIN_DIALOGUE_WORDS || rawCount > MAX_DIALOGUE_WORDS) {
    return false;
  }
  const tokens = extractSentenceTokens(sentence);
  return tokens.length >= MIN_DIALOGUE_WORDS && tokens.length <= MAX_DIALOGUE_WORDS;
}

/**
 * Option A mastery cutoff for earlier-lesson fallback eligibility:
 * - Unseen or 1 clean hit (correctStreak < 2): still needs practice.
 * - 2 clean hits with no lapses: retired from fallback.
 * - After any lapse (lapses > 0): requires 3 consecutive clean hits (correctStreak >= 3).
 * Does not rely on status === "mastered" because listening-only sentences have 1 pillar.
 */
export function isSentenceNeedingPractice(state?: SentenceSrsSummary): boolean {
  if (!state) return true;
  if (state.lapses > 0) {
    return state.correctStreak < 3;
  }
  return state.correctStreak < 2;
}

/**
 * Checks whether every core token (`isCore = true`) in a sentence's precomputed
 * `sentence_words` links has at least one linked `wordId` inside `knownWordIdSet`.
 * Unlinked core sentinels (`wordId === null`) always fail comprehension.
 */
export function evaluateSentenceCoreKnowledge(
  links: readonly SentenceWordLink[],
  knownWordIdSet: ReadonlySet<string>,
  batchWordIdSet?: ReadonlySet<string>
): { allCoreKnown: boolean; coreTokenCount: number; matchesBatch: boolean } {
  const coreByToken = new Map<string, string[]>();
  for (const link of links) {
    if (!link.isCore) continue;
    let bucket = coreByToken.get(link.tokenNorm);
    if (!bucket) {
      bucket = [];
      coreByToken.set(link.tokenNorm, bucket);
    }
    if (link.wordId) {
      bucket.push(link.wordId);
    }
  }

  if (coreByToken.size === 0) {
    return { allCoreKnown: false, coreTokenCount: 0, matchesBatch: false };
  }

  let matchesBatch = false;
  for (const wordIds of coreByToken.values()) {
    const knownHit = wordIds.some((wid) => knownWordIdSet.has(wid));
    if (!knownHit) {
      return { allCoreKnown: false, coreTokenCount: coreByToken.size, matchesBatch: false };
    }
    if (batchWordIdSet && wordIds.some((wid) => batchWordIdSet.has(wid))) {
      matchesBatch = true;
    }
  }

  return { allCoreKnown: true, coreTokenCount: coreByToken.size, matchesBatch };
}

interface ScoredCandidate {
  sentence: SentenceRow;
  uniqueMatched: number;
  rawLength: number;
  matchesBatch: boolean;
  needsPractice: boolean;
  score: number;
}

function computeCandidateScore(
  needsPractice: boolean,
  matchesBatch: boolean,
  uniqueMatched: number,
  rawLength: number
): number {
  const practiceBonus = needsPractice ? 100 : 0;
  const batchBonus = matchesBatch ? 25 : 0;
  const matchBonus = Math.min(10, uniqueMatched) * 3;
  // Prefer compact, natural 4-to-7 word sentences over 2-word fragments or 10-word stretches.
  const lengthPenalty = Math.abs(rawLength - 5);
  return practiceBonus + batchBonus + matchBonus - lengthPenalty;
}

function scoreCandidates(
  candidates: readonly SentenceRow[],
  knownKeySet: ReadonlySet<string>,
  batchKeySet: ReadonlySet<string>,
  knownIdSet: ReadonlySet<string>,
  batchIdSet: ReadonlySet<string>,
  sentenceWordLinks: Readonly<Record<string, readonly SentenceWordLink[]>> | undefined,
  sentenceStates: Readonly<Record<string, SentenceSrsSummary>>,
  requireUnmastered: boolean
): ScoredCandidate[] {
  const scored: ScoredCandidate[] = [];

  for (const sentence of candidates) {
    const needsPractice = isSentenceNeedingPractice(sentenceStates[sentence.id]);
    if (requireUnmastered && !needsPractice) continue;

    const rawLength = countRawSpokenWords(sentence);
    if (rawLength < MIN_DIALOGUE_WORDS || rawLength > MAX_DIALOGUE_WORDS) continue;

    const tokens = extractSentenceTokens(sentence);
    if (tokens.length < MIN_DIALOGUE_WORDS || tokens.length > MAX_DIALOGUE_WORDS) continue;

    const links = sentenceWordLinks?.[sentence.id];
    if (links && links.length > 0) {
      const evaluation = evaluateSentenceCoreKnowledge(links, knownIdSet, batchIdSet);
      if (!evaluation.allCoreKnown) continue;
      scored.push({
        sentence,
        uniqueMatched: evaluation.coreTokenCount,
        rawLength,
        matchesBatch: evaluation.matchesBatch,
        needsPractice,
        score: computeCandidateScore(
          needsPractice,
          evaluation.matchesBatch,
          evaluation.coreTokenCount,
          rawLength
        ),
      });
      continue;
    }

    // Fallback path for synthetic unit tests that pass knownWordKeys without sentence_words.
    const uniqueTokens = new Set(tokens);
    let uniqueMatched = 0;
    let matchesBatch = false;
    for (const tok of uniqueTokens) {
      if (knownKeySet.has(tok)) uniqueMatched += 1;
      if (batchKeySet.has(tok)) matchesBatch = true;
    }

    const coverage = uniqueMatched / uniqueTokens.size;
    if (uniqueMatched >= MIN_UNIQUE_MATCHES && coverage >= MIN_COVERAGE_RATIO) {
      scored.push({
        sentence,
        uniqueMatched,
        rawLength,
        matchesBatch,
        needsPractice,
        score: computeCandidateScore(needsPractice, matchesBatch, uniqueMatched, rawLength),
      });
    }
  }

  return scored;
}

function pickTopScored(scored: ScoredCandidate[]): SentenceRow | null {
  if (scored.length === 0) return null;

  const ordered = [...scored].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.uniqueMatched !== a.uniqueMatched) return b.uniqueMatched - a.uniqueMatched;
    return a.rawLength - b.rawLength;
  });

  const best = ordered[0];
  const nearTies = ordered
    .filter((item) => item.needsPractice === best.needsPractice && best.score - item.score <= 6)
    .slice(0, 4);

  return shuffle(nearTies)[0].sentence;
}

/**
 * Selects a short, 100%-comprehensible conversational sentence (0 unknown core words)
 * from the current lesson first. Automatically falls back to an unmastered, 100%-known
 * earlier-lesson sentence when the current lesson yields zero qualifying matches.
 */
export function selectComprehensibleDialogueWithSource(
  dialogueSentences: readonly SentenceRow[],
  knownWordKeys: readonly string[],
  options: DialogueSelectionOptions = {}
): DialogueSelectionResult | null {
  const knownKeySet = new Set(
    knownWordKeys.map(normalizeTokenForOverlap).filter((t) => t.length >= 2)
  );
  const knownIdSet = new Set(options.knownWordIds ?? []);
  if (knownKeySet.size === 0 && knownIdSet.size === 0) return null;

  const batchKeySet = new Set(
    (options.batchWordKeys ?? []).map(normalizeTokenForOverlap).filter((t) => t.length >= 2)
  );
  const batchIdSet = new Set(options.batchWordIds ?? []);
  const sentenceStates = options.sentenceStates ?? {};

  const primaryEligible = options.alreadyFiltered
    ? dialogueSentences
    : filterEligibleDialogueSentences(dialogueSentences);
  const primaryScored = scoreCandidates(
    primaryEligible,
    knownKeySet,
    batchKeySet,
    knownIdSet,
    batchIdSet,
    options.sentenceWordLinks,
    sentenceStates,
    false
  );
  const primaryPick = pickTopScored(primaryScored);
  if (primaryPick) {
    return { sentence: primaryPick, isFallback: false };
  }

  if (!options.fallbackCandidates || options.fallbackCandidates.length === 0) {
    return null;
  }

  const fallbackEligible = options.alreadyFiltered
    ? options.fallbackCandidates
    : filterEligibleDialogueSentences(options.fallbackCandidates);
  const fallbackScored = scoreCandidates(
    fallbackEligible,
    knownKeySet,
    batchKeySet,
    knownIdSet,
    batchIdSet,
    options.sentenceWordLinks,
    sentenceStates,
    true
  );
  const fallbackPick = pickTopScored(fallbackScored);
  if (!fallbackPick) return null;

  return { sentence: fallbackPick, isFallback: true };
}

/**
 * Builds 4 unique multiple-choice options for a dialogue listening question,
 * enforcing short sentences (2-10 words) and strict length matching (<= maxDeltaWords,
 * default +/-3 words). Never falls back to long sentences (Tier 4 removed); returns []
 * when fewer than 3 length-matched short distractors exist so callers can skip cleanly.
 */
export function buildLengthMatchedDialogueOptions(
  target: SentenceRow,
  candidatePool: readonly SentenceRow[],
  idPrefix = target.id,
  alreadyFiltered = false,
  maxDeltaWords = MAX_DISTRACTOR_WORD_DELTA
): DialogueOptionItem[] {
  const targetRawWc = countRawSpokenWords(target);
  const seenNl = new Set<string>([cleanComparisonText(target.translationNl).toLowerCase()]);
  const seenLat = new Set<string>();
  const seenAudio = new Set<string>();

  const targetLatKey = normalizeLatinSentenceKey(target.suraytLat);
  const targetAudioKey = normalizeAudioFilenameKey(target.audioUrl);
  if (targetLatKey) seenLat.add(targetLatKey);
  if (targetAudioKey) seenAudio.add(targetAudioKey);

  const eligiblePool = alreadyFiltered
    ? candidatePool
    : filterEligibleDialogueSentences(candidatePool);
  const shortCandidates = eligiblePool
    .filter((s) => s.id !== target.id && isSentenceShortEnough(s))
    .map((s) => ({ sentence: s, rawWc: countRawSpokenWords(s) }));

  const takeFromTier = (tier: { sentence: SentenceRow; rawWc: number }[], out: SentenceRow[]) => {
    for (const item of shuffle(tier)) {
      if (out.length >= 3) break;
      const nlKey = cleanComparisonText(item.sentence.translationNl).toLowerCase();
      const latKey = normalizeLatinSentenceKey(item.sentence.suraytLat);
      const audioKey = normalizeAudioFilenameKey(item.sentence.audioUrl);
      if (!nlKey || seenNl.has(nlKey)) continue;
      if (latKey && seenLat.has(latKey)) continue;
      if (audioKey && seenAudio.has(audioKey)) continue;
      seenNl.add(nlKey);
      if (latKey) seenLat.add(latKey);
      if (audioKey) seenAudio.add(audioKey);
      out.push(item.sentence);
    }
  };

  const distractors: SentenceRow[] = [];
  const tightDelta = Math.min(2, maxDeltaWords);

  // Tier 1: short candidates within +/-2 words
  takeFromTier(
    shortCandidates.filter((c) => Math.abs(c.rawWc - targetRawWc) <= tightDelta),
    distractors
  );

  // Tier 2: short candidates within +/-maxDeltaWords (hard ceiling: default 3)
  if (distractors.length < 3 && maxDeltaWords > tightDelta) {
    takeFromTier(
      shortCandidates.filter((c) => Math.abs(c.rawWc - targetRawWc) <= maxDeltaWords),
      distractors
    );
  }

  if (distractors.length < 3) {
    return [];
  }

  return shuffle([target, ...distractors]).map((s, idx) => ({
    id: `${idPrefix}_${idx}_${s.id}`,
    wordId: s.id,
    labelPrimary: s.translationNl,
    isCorrect: s.id === target.id,
  }));
}

import { SentenceRow } from "../db/schema";
import { shuffle } from "../core/utils/arrayUtils";
import {
  cleanComparisonText,
  filterEligibleDialogueSentences,
  normalizeAudioUrlKey,
  normalizeLatinSentenceKey,
} from "./sentenceEligibility";

export const MIN_DIALOGUE_WORDS = 2;
export const MAX_DIALOGUE_WORDS = 10;
export const MIN_UNIQUE_MATCHES = 2;
export const MIN_COVERAGE_RATIO = 0.5;

export interface SentenceSrsSummary {
  status: string;
  repetitions: number;
  lapses: number;
  correctStreak: number;
  intervalDays: number;
}

export interface DialogueSelectionOptions {
  batchWordKeys?: readonly string[];
  sentenceStates?: Readonly<Record<string, SentenceSrsSummary>>;
  fallbackCandidates?: readonly SentenceRow[];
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

interface ScoredCandidate {
  sentence: SentenceRow;
  coverage: number;
  uniqueMatched: number;
  rawLength: number;
  matchesBatch: boolean;
  needsPractice: boolean;
}

function scoreCandidates(
  candidates: readonly SentenceRow[],
  knownSet: ReadonlySet<string>,
  batchSet: ReadonlySet<string>,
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

    const uniqueTokens = new Set(tokens);
    let uniqueMatched = 0;
    let matchesBatch = false;
    for (const tok of uniqueTokens) {
      if (knownSet.has(tok)) uniqueMatched += 1;
      if (batchSet.has(tok)) matchesBatch = true;
    }

    const coverage = uniqueMatched / uniqueTokens.size;
    if (uniqueMatched >= MIN_UNIQUE_MATCHES && coverage >= MIN_COVERAGE_RATIO) {
      scored.push({ sentence, coverage, uniqueMatched, rawLength, matchesBatch, needsPractice });
    }
  }

  return scored;
}

function pickTopScored(scored: ScoredCandidate[]): SentenceRow | null {
  if (scored.length === 0) return null;

  const batchLinked = scored.filter((item) => item.matchesBatch);
  const pool = batchLinked.length > 0 ? batchLinked : scored;

  pool.sort((a, b) => {
    if (a.needsPractice !== b.needsPractice) return a.needsPractice ? -1 : 1;
    if (b.coverage !== a.coverage) return b.coverage - a.coverage;
    if (b.uniqueMatched !== a.uniqueMatched) return b.uniqueMatched - a.uniqueMatched;
    return a.rawLength - b.rawLength;
  });

  const best = pool[0];
  const nearTies = pool
    .filter(
      (item) => item.needsPractice === best.needsPractice && best.coverage - item.coverage <= 0.15
    )
    .slice(0, 4);

  return shuffle(nearTies)[0].sentence;
}

/**
 * Selects a short, comprehensible dialogue sentence from the current lesson first.
 * Falls back to an earlier-lesson sentence only when the current lesson yields zero
 * qualifying matches AND the earlier-lesson sentence is not yet well mastered.
 */
export function selectComprehensibleDialogueWithSource(
  dialogueSentences: readonly SentenceRow[],
  knownWordKeys: readonly string[],
  options: DialogueSelectionOptions = {}
): DialogueSelectionResult | null {
  if (knownWordKeys.length === 0) return null;

  const knownSet = new Set(
    knownWordKeys.map(normalizeTokenForOverlap).filter((t) => t.length >= 2)
  );
  if (knownSet.size === 0) return null;

  const batchSet = new Set(
    (options.batchWordKeys ?? []).map(normalizeTokenForOverlap).filter((t) => t.length >= 2)
  );
  const sentenceStates = options.sentenceStates ?? {};

  const primaryEligible = filterEligibleDialogueSentences(dialogueSentences);
  const primaryScored = scoreCandidates(primaryEligible, knownSet, batchSet, sentenceStates, false);
  const primaryPick = pickTopScored(primaryScored);
  if (primaryPick) {
    return { sentence: primaryPick, isFallback: false };
  }

  if (!options.fallbackCandidates || options.fallbackCandidates.length === 0) {
    return null;
  }

  const fallbackEligible = filterEligibleDialogueSentences(options.fallbackCandidates);
  const fallbackScored = scoreCandidates(
    fallbackEligible,
    knownSet,
    batchSet,
    sentenceStates,
    true
  );
  const fallbackPick = pickTopScored(fallbackScored);
  if (!fallbackPick) return null;

  return { sentence: fallbackPick, isFallback: true };
}

/**
 * Convenience wrapper returning only the chosen SentenceRow or null.
 */
export function selectComprehensibleDialogueSentence(
  dialogueSentences: readonly SentenceRow[],
  knownWordKeys: readonly string[],
  options: DialogueSelectionOptions = {}
): SentenceRow | null {
  return (
    selectComprehensibleDialogueWithSource(dialogueSentences, knownWordKeys, options)?.sentence ??
    null
  );
}

/**
 * Builds 4 unique multiple-choice options for a dialogue listening question,
 * matching distractor word count closely to the target sentence.
 * Gracefully widens the length window (+/-2 -> +/-4 -> <=10 closest -> any closest)
 * so sparse chapters like lesson_19 still produce valid 4-option questions.
 */
export function buildLengthMatchedDialogueOptions(
  target: SentenceRow,
  candidatePool: readonly SentenceRow[],
  idPrefix = target.id
): DialogueOptionItem[] {
  const targetRawWc = countRawSpokenWords(target);
  const seenNl = new Set<string>([cleanComparisonText(target.translationNl).toLowerCase()]);
  const seenLat = new Set<string>();
  const seenAudio = new Set<string>();

  const targetLatKey = normalizeLatinSentenceKey(target.suraytLat);
  const targetAudioKey = normalizeAudioUrlKey(target.audioUrl);
  if (targetLatKey) seenLat.add(targetLatKey);
  if (targetAudioKey) seenAudio.add(targetAudioKey);

  const uniqueCandidates = filterEligibleDialogueSentences(candidatePool)
    .filter((s) => s.id !== target.id)
    .map((s) => ({ sentence: s, rawWc: countRawSpokenWords(s) }));

  const takeFromTier = (tier: { sentence: SentenceRow; rawWc: number }[], out: SentenceRow[]) => {
    for (const item of shuffle(tier)) {
      if (out.length >= 3) break;
      const nlKey = cleanComparisonText(item.sentence.translationNl).toLowerCase();
      const latKey = normalizeLatinSentenceKey(item.sentence.suraytLat);
      const audioKey = normalizeAudioUrlKey(item.sentence.audioUrl);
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

  // Tier 1: short candidates within +/-2 words
  takeFromTier(
    uniqueCandidates.filter(
      (c) =>
        c.rawWc >= MIN_DIALOGUE_WORDS &&
        c.rawWc <= MAX_DIALOGUE_WORDS &&
        Math.abs(c.rawWc - targetRawWc) <= 2
    ),
    distractors
  );

  // Tier 2: short candidates within +/-4 words
  if (distractors.length < 3) {
    takeFromTier(
      uniqueCandidates.filter(
        (c) =>
          c.rawWc >= MIN_DIALOGUE_WORDS &&
          c.rawWc <= MAX_DIALOGUE_WORDS &&
          Math.abs(c.rawWc - targetRawWc) <= 4
      ),
      distractors
    );
  }

  // Tier 3: remaining short candidates sorted by closest word count
  if (distractors.length < 3) {
    const remainingShort = shuffle(
      uniqueCandidates.filter((c) => c.rawWc >= MIN_DIALOGUE_WORDS && c.rawWc <= MAX_DIALOGUE_WORDS)
    ).sort((a, b) => Math.abs(a.rawWc - targetRawWc) - Math.abs(b.rawWc - targetRawWc));
    takeFromTier(remainingShort, distractors);
  }

  // Tier 4: last resort for ultra-sparse lessons (e.g. lesson_19), closest length overall
  if (distractors.length < 3) {
    const remainingAll = shuffle(uniqueCandidates).sort(
      (a, b) => Math.abs(a.rawWc - targetRawWc) - Math.abs(b.rawWc - targetRawWc)
    );
    takeFromTier(remainingAll, distractors);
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

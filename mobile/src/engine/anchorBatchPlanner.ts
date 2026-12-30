import { SentenceRow, WordRow } from "../db/schema";
import {
  countRawSpokenWords,
  isSentenceNeedingPractice,
  isSentenceShortEnough,
  MAX_DISTRACTOR_WORD_DELTA,
  SentencePracticeSummary,
  SentenceWordLink,
} from "./dialogueSelector";
import { parsePrecomputedBuildChunks } from "./sentenceBuildBuilder";
import { filterEligibleDialogueSentences } from "./sentenceEligibility";

export interface OrderedLessonWord {
  word: WordRow;
  orderIndex: number;
}

export interface AnchorBatchPlanInput {
  /** Unlearned lesson words, already sorted by priority_tier, order_index, id. */
  unlearned: readonly OrderedLessonWord[];
  /** Already-learned lesson words, sorted by review weakness. */
  learned: readonly OrderedLessonWord[];
  /** Eligible known word IDs prior to this round (earlier reps >= 2 + learned in lesson). */
  priorKnownWordIds: readonly string[];
  dialogueSentences: readonly SentenceRow[];
  sentenceWordLinks: Readonly<Record<string, readonly SentenceWordLink[]>>;
  sentencePracticeStates: Readonly<Record<string, SentencePracticeSummary>>;
  baseBatchSize?: number;
  maxAnchorBatchSize?: number;
}

export interface AnchorBatchPlanResult {
  batchWords: WordRow[];
  refresherWordIds: string[];
  anchorSentenceId: string | null;
}

interface AnchorCandidate {
  sentence: SentenceRow;
  missingWordIds: string[];
  score: number;
}

/**
 * Plans a backward-design word batch (4 words by default, expanding to 5 when an anchor
 * sentence needs exactly 5 unlearned core words from the current lesson):
 * - Enforces strict priority_tier = 1 protection: while unlearned tier-1 words exist,
 *   an anchor sentence must include at least one unlearned tier-1 word.
 * - Requires 0 unlinked core sentinels and 0 future-only core words outside
 *   `priorKnownWordIds U unlearned`.
 * - Falls back cleanly to standard `priority_tier, order_index` slicing when no anchor exists.
 */
export function planAnchorGuidedBatch(input: AnchorBatchPlanInput): AnchorBatchPlanResult {
  const baseBatchSize = input.baseBatchSize ?? 4;
  const maxAnchorBatchSize = Math.max(baseBatchSize, input.maxAnchorBatchSize ?? 5);

  const fallbackSlice = (): AnchorBatchPlanResult => {
    const selectedNew = input.unlearned.slice(0, baseBatchSize);
    const neededRefreshers = Math.max(0, baseBatchSize - selectedNew.length);
    const paddedLearned = input.learned.slice(0, neededRefreshers);
    return {
      batchWords: [...selectedNew, ...paddedLearned].map((r) => r.word),
      refresherWordIds: paddedLearned.map((r) => r.word.id),
      anchorSentenceId: null,
    };
  };

  if (input.unlearned.length === 0 || input.dialogueSentences.length === 0) {
    return fallbackSlice();
  }

  const priorKnownSet = new Set(input.priorKnownWordIds);
  const unlearnedById = new Map<string, OrderedLessonWord>();
  const rankByWordId = new Map<string, number>();
  input.unlearned.forEach((entry, idx) => {
    if (entry.word.priorityTier !== 3) {
      unlearnedById.set(entry.word.id, entry);
      rankByWordId.set(entry.word.id, idx);
    }
  });

  const hasUnlearnedTier1 = input.unlearned.some((entry) => entry.word.priorityTier === 1);
  const eligibleShortSentences = filterEligibleDialogueSentences(input.dialogueSentences).filter(
    isSentenceShortEnough
  );
  const sentenceWordCounts = new Map<string, number>();
  const sentenceNlKeys = new Map<string, string>();
  for (const s of eligibleShortSentences) {
    sentenceWordCounts.set(s.id, countRawSpokenWords(s));
    sentenceNlKeys.set(s.id, s.translationNl.trim().toLowerCase());
  }

  const hasLengthMatchedD1Pool = (target: SentenceRow): boolean => {
    const targetWords = sentenceWordCounts.get(target.id) ?? 0;
    const targetNl = sentenceNlKeys.get(target.id) ?? "";
    const seenNl = new Set<string>(targetNl ? [targetNl] : []);
    let distractorCount = 0;
    for (const candidate of eligibleShortSentences) {
      if (candidate.id === target.id) continue;
      const candWords = sentenceWordCounts.get(candidate.id) ?? 0;
      if (Math.abs(candWords - targetWords) > MAX_DISTRACTOR_WORD_DELTA) continue;
      const nlKey = sentenceNlKeys.get(candidate.id) ?? "";
      if (!nlKey || seenNl.has(nlKey)) continue;
      seenNl.add(nlKey);
      distractorCount += 1;
      if (distractorCount >= 3) return true;
    }
    return false;
  };

  const candidates: AnchorCandidate[] = [];

  for (const sentence of eligibleShortSentences) {
    const hasBuildChunks = parsePrecomputedBuildChunks(sentence.buildChunksJson) !== null;
    if (!hasBuildChunks && !hasLengthMatchedD1Pool(sentence)) continue;
    const links = input.sentenceWordLinks[sentence.id];
    if (!links || links.length === 0) continue;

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
    if (coreByToken.size === 0) continue;

    const missingSet = new Set<string>();
    let resolvable = true;

    for (const wordIds of coreByToken.values()) {
      if (wordIds.length === 0) {
        resolvable = false;
        break;
      }
      if (wordIds.some((wid) => priorKnownSet.has(wid))) {
        continue;
      }
      const inUnlearned = wordIds
        .filter((wid) => unlearnedById.has(wid))
        .sort((a, b) => (rankByWordId.get(a) ?? 9999) - (rankByWordId.get(b) ?? 9999));

      if (inUnlearned.length === 0) {
        resolvable = false;
        break;
      }
      missingSet.add(inUnlearned[0]);
    }

    if (!resolvable || missingSet.size === 0 || missingSet.size > maxAnchorBatchSize) {
      continue;
    }

    const missingWordIds = Array.from(missingSet).sort(
      (a, b) => (rankByWordId.get(a) ?? 9999) - (rankByWordId.get(b) ?? 9999)
    );

    const tier1Count = missingWordIds.filter(
      (wid) => unlearnedById.get(wid)?.word.priorityTier === 1
    ).length;

    // Strict tier-1 protection: never skip unlearned priority_tier = 1 words for a tier-2 anchor.
    if (hasUnlearnedTier1 && tier1Count === 0) {
      continue;
    }

    const needsPractice = isSentenceNeedingPractice(input.sentencePracticeStates[sentence.id]);
    const rawWords = sentenceWordCounts.get(sentence.id) ?? countRawSpokenWords(sentence);
    const inSweetSpotLength = rawWords >= 4 && rawWords <= 9;
    const allTier1 = tier1Count === missingWordIds.length;
    const avgRank =
      missingWordIds.reduce((sum, wid) => sum + (rankByWordId.get(wid) ?? 0), 0) /
      missingWordIds.length;

    const score =
      (needsPractice ? 120 : 0) +
      (hasBuildChunks ? 35 : 0) +
      (allTier1 ? 30 : tier1Count * 8) +
      (inSweetSpotLength ? 15 : 0) +
      (missingWordIds.length <= baseBatchSize ? 10 : 0) -
      avgRank * 0.5;

    candidates.push({ sentence, missingWordIds, score });
  }

  if (candidates.length === 0) {
    return fallbackSlice();
  }

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.sentence.id.localeCompare(b.sentence.id);
  });

  const chosen = candidates[0];
  const targetBatchSize = Math.max(baseBatchSize, chosen.missingWordIds.length);
  const selectedIds = new Set<string>(chosen.missingWordIds);
  const selectedWords: WordRow[] = chosen.missingWordIds
    .map((wid) => unlearnedById.get(wid)?.word)
    .filter((w): w is WordRow => Boolean(w));

  for (const entry of input.unlearned) {
    if (selectedWords.length >= targetBatchSize) break;
    if (!selectedIds.has(entry.word.id)) {
      selectedIds.add(entry.word.id);
      selectedWords.push(entry.word);
    }
  }

  const neededRefreshers = Math.max(0, baseBatchSize - selectedWords.length);
  const paddedLearned = input.learned.slice(0, neededRefreshers);
  const batchWords = [...selectedWords, ...paddedLearned.map((r) => r.word)];
  const refresherWordIds = paddedLearned.map((r) => r.word.id);

  return {
    batchWords,
    refresherWordIds,
    anchorSentenceId: chosen.sentence.id,
  };
}

import type { LessonRow, SentenceRow, WordRow } from "../../../db/schema";
import { planAnchorGuidedBatch, type OrderedLessonWord } from "../../../engine/anchorBatchPlanner";
import { getLearningPath } from "../../../engine/learningPathMeta";
import type { SentencePracticeSummary, SentenceWordLink } from "../../../engine/dialogueSelector";
import type { SuraytDrizzleDb } from "./BaseRepository";
import {
  queryDialogueSentencesForLessons,
  queryEligibleKnownWordIds,
  querySentencePracticeStates,
  querySentenceWordLinks,
} from "./lessonDialogueQueries";
import {
  hasLessonWordsMapping,
  partitionAndSortRoundWords,
  queryRoundWordsWithSrs,
} from "./lessonWordQueries";

export interface LessonRoundSelection {
  allLessonWords: WordRow[];
  learnedWords: WordRow[];
  /** The words of the round: new words first, then learned ones that fill it up. */
  batchWords: WordRow[];
  refresherWordIds: string[];
  anchorSentenceId: string | null;
  priorKnownWordIds: string[];
  dialogueSentences: SentenceRow[];
  sentenceWordLinks: Record<string, SentenceWordLink[]>;
  sentencePracticeStates: Record<string, SentencePracticeSummary>;
}

/** New words in chapter order, then the learned ones as they were. */
function sortByLessonOrder(batch: WordRow[], ordered: readonly OrderedLessonWord[]): WordRow[] {
  const inBatch = new Set(batch.map((word) => word.id));
  const fresh = ordered.map((entry) => entry.word).filter((word) => inBatch.has(word.id));
  const freshIds = new Set(fresh.map((word) => word.id));
  return [...fresh, ...batch.filter((word) => !freshIds.has(word.id))];
}

/**
 * Picks the words of the next round, without exercises or distractors. The only source for both
 * the round itself and the word count on the start screen, so the two can never differ.
 */
export function selectLessonRound(
  db: SuraytDrizzleDb,
  lesson: Pick<LessonRow, "id" | "orderIndex">,
  batchSize: number
): LessonRoundSelection {
  const joined = queryRoundWordsWithSrs(db, lesson.id, hasLessonWordsMapping(db));
  const isBeside = getLearningPath().scriptTrack === "beside";
  const { unlearned, learned } = partitionAndSortRoundWords(joined, isBeside);
  const learnedWords = learned.map((r) => r.word);

  const dialogueSentences = queryDialogueSentencesForLessons(db, [lesson.id]);
  const sentencePracticeStates = querySentencePracticeStates(db);
  const sentenceWordLinks = querySentenceWordLinks(
    db,
    dialogueSentences.map((s) => s.id)
  );
  const priorKnownWordIds = queryEligibleKnownWordIds(
    db,
    lesson.orderIndex,
    lesson.id,
    learnedWords
  );

  // Beside the script, a sentence may only follow the next words, never pull later ones forward.
  const planned = planAnchorGuidedBatch({
    unlearned: isBeside ? unlearned.slice(0, batchSize) : unlearned,
    learned,
    priorKnownWordIds,
    dialogueSentences,
    sentenceWordLinks,
    sentencePracticeStates,
    baseBatchSize: batchSize,
    maxAnchorBatchSize: isBeside ? batchSize : Math.max(batchSize, 5),
  });
  const batchWords = isBeside
    ? sortByLessonOrder(planned.batchWords, unlearned)
    : planned.batchWords;

  return {
    ...planned,
    batchWords,
    allLessonWords: [...unlearned.map((r) => r.word), ...learnedWords],
    learnedWords,
    priorKnownWordIds,
    dialogueSentences,
    sentenceWordLinks,
    sentencePracticeStates,
  };
}

import type { LessonRow, SentenceRow, WordRow } from "../../../db/schema";
import { planAnchorGuidedBatch } from "../../../engine/anchorBatchPlanner";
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
  const { unlearned, learned } = partitionAndSortRoundWords(joined);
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

  const planned = planAnchorGuidedBatch({
    unlearned,
    learned,
    priorKnownWordIds,
    dialogueSentences,
    sentenceWordLinks,
    sentencePracticeStates,
    baseBatchSize: batchSize,
    maxAnchorBatchSize: Math.max(batchSize, 5),
  });

  return {
    ...planned,
    allLessonWords: [...unlearned.map((r) => r.word), ...learnedWords],
    learnedWords,
    priorKnownWordIds,
    dialogueSentences,
    sentenceWordLinks,
    sentencePracticeStates,
  };
}

import { eq, inArray } from "drizzle-orm";
import { lessonWords, srsCards, WordRow, words } from "../../../db/schema";
import type { SuraytDrizzleDb } from "./BaseRepository";
import { isWordLearnedForCurriculum } from "./wordQualification";

const STATUS_PRIORITY: Record<string, number> = {
  new: 1,
  learning: 2,
  review: 3,
  mastered: 4,
};

export interface LessonWordProgressRow {
  lessonId: string | null;
  repetitions: number | null;
  meaningQualified: number | null;
  status: string | null;
}

export interface RoundWordWithSrs {
  word: WordRow;
  orderIndex: number;
  status: string | null;
  lapses: number | null;
  avgResponseMs: number | null;
  repetitions: number | null;
  meaningQualified: number | null;
}

export interface RefreshWordWithSrs {
  word: WordRow;
  lapses: number | null;
  nextReviewAt: number | null;
  repetitions: number | null;
}

export function queryLessonWordProgress(
  db: SuraytDrizzleDb,
  useJunction: boolean
): LessonWordProgressRow[] {
  return useJunction
    ? db
        .select({
          lessonId: lessonWords.lessonId,
          repetitions: srsCards.repetitions,
          meaningQualified: srsCards.meaningQualified,
          status: srsCards.status,
        })
        .from(lessonWords)
        .innerJoin(words, eq(words.id, lessonWords.wordId))
        .leftJoin(srsCards, eq(srsCards.itemId, words.id))
        .all()
    : db
        .select({
          lessonId: words.lessonId,
          repetitions: srsCards.repetitions,
          meaningQualified: srsCards.meaningQualified,
          status: srsCards.status,
        })
        .from(words)
        .leftJoin(srsCards, eq(srsCards.itemId, words.id))
        .all();
}

export function queryWordsOrderedByWeakness(
  db: SuraytDrizzleDb,
  lessonIds: string[],
  useJunction: boolean
): WordRow[] {
  if (!lessonIds.length) return [];
  const rawRows = useJunction
    ? db
        .select({
          word: words,
          lapses: srsCards.lapses,
          avgResponseMs: srsCards.avgResponseMs,
          repetitions: srsCards.repetitions,
        })
        .from(lessonWords)
        .innerJoin(words, eq(words.id, lessonWords.wordId))
        .leftJoin(srsCards, eq(srsCards.itemId, words.id))
        .where(inArray(lessonWords.lessonId, lessonIds))
        .all()
    : db
        .select({
          word: words,
          lapses: srsCards.lapses,
          avgResponseMs: srsCards.avgResponseMs,
          repetitions: srsCards.repetitions,
        })
        .from(words)
        .leftJoin(srsCards, eq(srsCards.itemId, words.id))
        .where(inArray(words.lessonId, lessonIds))
        .all();

  const seenIds = new Set<string>();
  const rows = rawRows.filter((r) => {
    if (seenIds.has(r.word.id)) return false;
    seenIds.add(r.word.id);
    return true;
  });

  rows.sort((a, b) => {
    const lapseDiff = (b.lapses ?? 0) - (a.lapses ?? 0);
    if (lapseDiff !== 0) return lapseDiff;
    const msDiff = (b.avgResponseMs ?? 0) - (a.avgResponseMs ?? 0);
    if (msDiff !== 0) return msDiff;
    return (a.repetitions ?? 0) - (b.repetitions ?? 0);
  });

  return rows.map((r) => r.word);
}

export function queryRoundWordsWithSrs(
  db: SuraytDrizzleDb,
  lessonId: string,
  useJunction: boolean
): RoundWordWithSrs[] {
  return useJunction
    ? db
        .select({
          word: words,
          orderIndex: lessonWords.orderIndex,
          status: srsCards.status,
          lapses: srsCards.lapses,
          avgResponseMs: srsCards.avgResponseMs,
          repetitions: srsCards.repetitions,
          meaningQualified: srsCards.meaningQualified,
        })
        .from(lessonWords)
        .innerJoin(words, eq(words.id, lessonWords.wordId))
        .leftJoin(srsCards, eq(srsCards.itemId, words.id))
        .where(eq(lessonWords.lessonId, lessonId))
        .all()
    : db
        .select({
          word: words,
          status: srsCards.status,
          lapses: srsCards.lapses,
          avgResponseMs: srsCards.avgResponseMs,
          repetitions: srsCards.repetitions,
          meaningQualified: srsCards.meaningQualified,
        })
        .from(words)
        .leftJoin(srsCards, eq(srsCards.itemId, words.id))
        .where(eq(words.lessonId, lessonId))
        .all()
        .map((row) => ({ ...row, orderIndex: 1000 }));
}

export function partitionAndSortRoundWords(joined: RoundWordWithSrs[]): {
  unlearned: RoundWordWithSrs[];
  learned: RoundWordWithSrs[];
} {
  const unlearned = joined
    .filter((r) => !isWordLearnedForCurriculum(r.repetitions, r.meaningQualified))
    .sort((a, b) => {
      const tierDiff = (a.word.priorityTier ?? 2) - (b.word.priorityTier ?? 2);
      if (tierDiff !== 0) return tierDiff;
      const orderDiff = (a.orderIndex ?? 1000) - (b.orderIndex ?? 1000);
      if (orderDiff !== 0) return orderDiff;
      return a.word.id.localeCompare(b.word.id);
    });

  const learned = joined
    .filter((r) => isWordLearnedForCurriculum(r.repetitions, r.meaningQualified))
    .sort((a, b) => {
      const pA = STATUS_PRIORITY[a.status ?? "learning"] ?? 4;
      const pB = STATUS_PRIORITY[b.status ?? "learning"] ?? 4;
      if (pA !== pB) return pA - pB;
      const lapseDiff = (b.lapses ?? 0) - (a.lapses ?? 0);
      if (lapseDiff !== 0) return lapseDiff;
      const msDiff = (b.avgResponseMs ?? 0) - (a.avgResponseMs ?? 0);
      if (msDiff !== 0) return msDiff;
      const repDiff = (a.repetitions ?? 0) - (b.repetitions ?? 0);
      if (repDiff !== 0) return repDiff;
      const tierDiff = (a.word.priorityTier ?? 2) - (b.word.priorityTier ?? 2);
      if (tierDiff !== 0) return tierDiff;
      const orderDiff = (a.orderIndex ?? 1000) - (b.orderIndex ?? 1000);
      if (orderDiff !== 0) return orderDiff;
      return a.word.id.localeCompare(b.word.id);
    });

  return { unlearned, learned };
}

export function queryRefreshWordsWithSrs(
  db: SuraytDrizzleDb,
  lessonId: string,
  useJunction: boolean
): RefreshWordWithSrs[] {
  const joined = useJunction
    ? db
        .select({
          word: words,
          lapses: srsCards.lapses,
          nextReviewAt: srsCards.nextReviewAt,
          repetitions: srsCards.repetitions,
        })
        .from(lessonWords)
        .innerJoin(words, eq(words.id, lessonWords.wordId))
        .leftJoin(srsCards, eq(srsCards.itemId, words.id))
        .where(eq(lessonWords.lessonId, lessonId))
        .all()
    : db
        .select({
          word: words,
          lapses: srsCards.lapses,
          nextReviewAt: srsCards.nextReviewAt,
          repetitions: srsCards.repetitions,
        })
        .from(words)
        .leftJoin(srsCards, eq(srsCards.itemId, words.id))
        .where(eq(words.lessonId, lessonId))
        .all();

  joined.sort((a, b) => {
    const lapseDiff = (b.lapses ?? 0) - (a.lapses ?? 0);
    if (lapseDiff !== 0) return lapseDiff;
    const nextDiff = (a.nextReviewAt ?? 0) - (b.nextReviewAt ?? 0);
    if (nextDiff !== 0) return nextDiff;
    return (a.repetitions ?? 0) - (b.repetitions ?? 0);
  });

  return joined;
}

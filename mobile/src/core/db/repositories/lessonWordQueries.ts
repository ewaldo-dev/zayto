import { and, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { lessons, lessonWords, srsCards, WordRow, words } from "../../../db/schema";
import { PARKED_LESSON_MIN_ORDER_INDEX } from "../../../engine/learningPathMeta";
import type { SuraytDrizzleDb } from "./BaseRepository";
import { isWordLearnedForCurriculum } from "./wordQualification";

export function activePathLessonCondition() {
  return and(gt(lessons.coursePart, 0), lt(lessons.orderIndex, PARKED_LESSON_MIN_ORDER_INDEX))!;
}

export function hasLessonWordsMapping(db: SuraytDrizzleDb): boolean {
  const sample = db.select({ wordId: lessonWords.wordId }).from(lessonWords).limit(1).get();
  return Boolean(sample);
}

export function wordSrsJoinCondition() {
  return and(eq(srsCards.itemId, words.id), eq(srsCards.itemType, "word"))!;
}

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
        .leftJoin(srsCards, wordSrsJoinCondition())
        .all()
    : db
        .select({
          lessonId: words.lessonId,
          repetitions: srsCards.repetitions,
          meaningQualified: srsCards.meaningQualified,
          status: srsCards.status,
        })
        .from(words)
        .leftJoin(srsCards, wordSrsJoinCondition())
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
        .leftJoin(srsCards, wordSrsJoinCondition())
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
        .leftJoin(srsCards, wordSrsJoinCondition())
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
        .leftJoin(srsCards, wordSrsJoinCondition())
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
        .leftJoin(srsCards, wordSrsJoinCondition())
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
        .leftJoin(srsCards, wordSrsJoinCondition())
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
        .leftJoin(srsCards, wordSrsJoinCondition())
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

export interface ExtraWordPoolOptions {
  excludeLessonId: string;
  phaseRange?: { minOrder: number; maxOrder: number } | null;
  limit?: number;
}

/**
 * Collects active-lesson distractor words for exams and small-lesson fallbacks.
 * Words belonging to the excluded lesson are skipped, parked lessons
 * (`course_part = 0` or `order_index >= 98`) never contribute, and the
 * `words.lesson_id` fallback only applies to words without any `lesson_words` row.
 *
 * Tiers are queried in bounded, ordered chunks: phase-primary, phase-legacy,
 * all-active-primary, all-active-legacy, each sorted by distance to the excluded
 * lesson. Further tiers only run when previous tiers did not fill `limit`.
 */
function mapRawWordRow(row: Record<string, unknown>): WordRow {
  return {
    id: String(row.id),
    lessonId: (row.lesson_id as string | null) ?? null,
    sourceSection: (row.source_section as string | null) ?? null,
    suraytLat: String(row.surayt_lat),
    suraytLatSearch: String(row.surayt_lat_search),
    suraytSerto: String(row.surayt_serto),
    suraytSertoUnvocalized: String(row.surayt_serto_unvocalized),
    rootRadicals: (row.root_radicals as string | null) ?? null,
    partOfSpeech: String(row.part_of_speech),
    gender: (row.gender as string | null) ?? null,
    pluralLat: (row.plural_lat as string | null) ?? null,
    pluralSerto: (row.plural_serto as string | null) ?? null,
    translationNl: String(row.translation_nl),
    translationEn: String(row.translation_en),
    translationDe: String(row.translation_de),
    audioUrl: (row.audio_url as string | null) ?? null,
    audioAltUrl: (row.audio_alt_url as string | null) ?? null,
    audioVerified: Number(row.audio_verified ?? 0),
    audioLocal: (row.audio_local as string | null) ?? null,
    category: String(row.category),
    priorityTier: Number(row.priority_tier ?? 2),
  };
}

export function queryExtraWordPool(db: SuraytDrizzleDb, options: ExtraWordPoolOptions): WordRow[] {
  const limit = options.limit ?? 40;
  const excludeLessonId = options.excludeLessonId;
  const targetRow = db
    .select({ orderIndex: lessons.orderIndex })
    .from(lessons)
    .where(eq(lessons.id, excludeLessonId))
    .get();
  const targetOrderIndex = targetRow?.orderIndex ?? null;

  const selected: WordRow[] = [];
  const seen = new Set<string>();
  const collectRows = (rows: WordRow[]): boolean => {
    for (const word of rows) {
      if (seen.has(word.id)) continue;
      seen.add(word.id);
      selected.push(word);
      if (selected.length >= limit) return true;
    }
    return false;
  };

  const excludedCte = sql`WITH excluded AS MATERIALIZED (
    SELECT word_id FROM lesson_words WHERE lesson_id = ${excludeLessonId}
    UNION
    SELECT id FROM words WHERE lesson_id = ${excludeLessonId}
  )`;

  const fetchPrimaryRows = (range: { minOrder: number; maxOrder: number } | null): void => {
    if (selected.length >= limit) return;
    // At most `selected.length` rows can be duplicates, so `limit` rows always
    // contain enough unseen candidates to fill the remaining slots.
    const rows = range
      ? (db.all<Record<string, unknown>>(sql`
          ${excludedCte}
          SELECT w.*
          FROM lesson_words lw
          JOIN words w ON w.id = lw.word_id
          JOIN lessons l ON l.id = lw.lesson_id
          WHERE l.course_part > 0
            AND l.order_index < ${PARKED_LESSON_MIN_ORDER_INDEX}
            AND l.id <> ${excludeLessonId}
            AND l.order_index >= ${range.minOrder}
            AND l.order_index <= ${range.maxOrder}
            AND lw.word_id NOT IN (SELECT word_id FROM excluded)
          GROUP BY lw.word_id
          ORDER BY
            MIN(COALESCE(ABS(l.order_index - ${targetOrderIndex}), 0)),
            MIN(l.order_index),
            MIN(lw.order_index),
            lw.word_id
          LIMIT ${limit}
        `) as unknown as Record<string, unknown>[])
      : (db.all<Record<string, unknown>>(sql`
          ${excludedCte}
          SELECT w.*
          FROM lesson_words lw
          JOIN words w ON w.id = lw.word_id
          JOIN lessons l ON l.id = lw.lesson_id
          WHERE l.course_part > 0
            AND l.order_index < ${PARKED_LESSON_MIN_ORDER_INDEX}
            AND l.id <> ${excludeLessonId}
            AND lw.word_id NOT IN (SELECT word_id FROM excluded)
          GROUP BY lw.word_id
          ORDER BY
            MIN(COALESCE(ABS(l.order_index - ${targetOrderIndex}), 0)),
            MIN(l.order_index),
            MIN(lw.order_index),
            lw.word_id
          LIMIT ${limit}
        `) as unknown as Record<string, unknown>[]);
    collectRows(rows.map(mapRawWordRow));
  };

  const fetchLegacyRows = (range: { minOrder: number; maxOrder: number } | null): void => {
    if (selected.length >= limit) return;
    const rows = range
      ? (db.all<Record<string, unknown>>(sql`
          ${excludedCte}
          SELECT w.*
          FROM words w
          JOIN lessons l ON l.id = w.lesson_id
          WHERE l.course_part > 0
            AND l.order_index < ${PARKED_LESSON_MIN_ORDER_INDEX}
            AND l.id <> ${excludeLessonId}
            AND l.order_index >= ${range.minOrder}
            AND l.order_index <= ${range.maxOrder}
            AND w.id NOT IN (SELECT word_id FROM excluded)
            AND NOT EXISTS (SELECT 1 FROM lesson_words lwx WHERE lwx.word_id = w.id)
          ORDER BY
            COALESCE(ABS(l.order_index - ${targetOrderIndex}), 0),
            l.order_index,
            w.id
          LIMIT ${limit}
        `) as unknown as Record<string, unknown>[])
      : (db.all<Record<string, unknown>>(sql`
          ${excludedCte}
          SELECT w.*
          FROM words w
          JOIN lessons l ON l.id = w.lesson_id
          WHERE l.course_part > 0
            AND l.order_index < ${PARKED_LESSON_MIN_ORDER_INDEX}
            AND l.id <> ${excludeLessonId}
            AND w.id NOT IN (SELECT word_id FROM excluded)
            AND NOT EXISTS (SELECT 1 FROM lesson_words lwx WHERE lwx.word_id = w.id)
          ORDER BY
            COALESCE(ABS(l.order_index - ${targetOrderIndex}), 0),
            l.order_index,
            w.id
          LIMIT ${limit}
        `) as unknown as Record<string, unknown>[]);
    collectRows(rows.map(mapRawWordRow));
  };

  if (options.phaseRange) {
    fetchPrimaryRows(options.phaseRange);
    fetchLegacyRows(options.phaseRange);
  }
  fetchPrimaryRows(null);
  fetchLegacyRows(null);
  return selected;
}

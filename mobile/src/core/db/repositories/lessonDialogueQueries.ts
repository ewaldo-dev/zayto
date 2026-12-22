import { and, asc, eq, gte, inArray, isNotNull, like, lt, lte, ne } from "drizzle-orm";
import {
  lessons,
  lessonWords,
  SentenceRow,
  sentences,
  sentenceWords,
  srsCards,
  WordRow,
  words,
} from "../../../db/schema";
import {
  isSentenceShortEnough,
  normalizeTokenForOverlap,
  SentenceSrsSummary,
  SentenceWordLink,
} from "../../../engine/dialogueSelector";
import {
  DEFAULT_ALLOWED_DIALOGUE_KINDS,
  filterEligibleDialogueSentences,
} from "../../../engine/sentenceEligibility";
import { SuraytDrizzleDb } from "./BaseRepository";

const PARENS_ANNOTATION_RE = /\([^)]*\)/g;
const GRAMMAR_NOISE_KEYS = new Set(["ev", "mv", "vr", "mn", "sg", "pl", "imp", "inf"]);
export const SQLITE_IN_CHUNK_SIZE = 400;

export function chunkArray<T>(items: readonly T[], size = SQLITE_IN_CHUNK_SIZE): T[][] {
  if (items.length <= size) return items.length > 0 ? [[...items]] : [];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

export function resolveParentChapterLessonId(db: SuraytDrizzleDb, lessonId: string): string | null {
  const match = /^lesson_(\d{2})[b-z]_/.exec(lessonId);
  if (!match) return null;
  const row = db
    .select({ id: lessons.id })
    .from(lessons)
    .where(and(like(lessons.id, `lesson_${match[1]}_%`), ne(lessons.id, lessonId)))
    .orderBy(asc(lessons.orderIndex))
    .limit(1)
    .get();
  return row?.id ?? null;
}

/**
 * Extracts normalized vocabulary keys from words, stripping parenthetical grammar
 * annotations like `(m.ev.)` and filtering morphological noise tags (`ev`, `mv`).
 */
export function extractNormalizedWordKeys(wordList: readonly WordRow[]): string[] {
  const keys = new Set<string>();
  for (const w of wordList) {
    if (w.priorityTier === 3) continue;
    const raw = (w.suraytLatSearch || w.suraytLat).replace(PARENS_ANNOTATION_RE, " ");
    for (const part of raw.split(/[\s,.?!:;()/-]+/)) {
      const normalized = normalizeTokenForOverlap(part);
      if (normalized.length >= 2 && !GRAMMAR_NOISE_KEYS.has(normalized)) {
        keys.add(normalized);
      }
    }
  }
  return Array.from(keys);
}

export function queryDialogueSentencesForLessons(
  db: SuraytDrizzleDb,
  lessonIds: string[],
  limit?: number
): SentenceRow[] {
  if (!lessonIds.length) return [];
  const rows = db
    .select()
    .from(sentences)
    .where(
      and(
        inArray(sentences.lessonId, lessonIds),
        isNotNull(sentences.audioUrl),
        inArray(sentences.sentenceKind, [...DEFAULT_ALLOWED_DIALOGUE_KINDS])
      )
    )
    .all();

  const valid = filterEligibleDialogueSentences(rows);
  if (valid.length > 0) {
    return typeof limit === "number" ? valid.slice(0, limit) : valid;
  }

  const parentIds = Array.from(
    new Set(
      lessonIds
        .map((id) => resolveParentChapterLessonId(db, id))
        .filter((id): id is string => Boolean(id) && !lessonIds.includes(id as string))
    )
  );
  if (!parentIds.length) return [];

  const parentRows = db
    .select()
    .from(sentences)
    .where(
      and(
        inArray(sentences.lessonId, parentIds),
        isNotNull(sentences.audioUrl),
        inArray(sentences.sentenceKind, [...DEFAULT_ALLOWED_DIALOGUE_KINDS])
      )
    )
    .all();
  const validParents = filterEligibleDialogueSentences(parentRows);
  return typeof limit === "number" ? validParents.slice(0, limit) : validParents;
}

/**
 * Loads short, eligible conversational sentences from earlier lessons in curriculum order
 * (excluding sentences already in the current lesson pool) for unmastered fallback
 * and length-matched cross-lesson distractors.
 */
export function queryFallbackDialogueSentencesForPriorLessons(
  db: SuraytDrizzleDb,
  currentOrderIndex: number,
  excludeIds: ReadonlySet<string>
): SentenceRow[] {
  if (currentOrderIndex <= 1) return [];
  const priorLessons = db
    .select({ id: lessons.id })
    .from(lessons)
    .where(lt(lessons.orderIndex, currentOrderIndex))
    .orderBy(asc(lessons.orderIndex))
    .all();
  if (!priorLessons.length) return [];

  const rows = db
    .select()
    .from(sentences)
    .where(
      and(
        inArray(
          sentences.lessonId,
          priorLessons.map((l) => l.id)
        ),
        isNotNull(sentences.audioUrl),
        inArray(sentences.sentenceKind, [...DEFAULT_ALLOWED_DIALOGUE_KINDS])
      )
    )
    .all();

  return filterEligibleDialogueSentences(rows).filter(
    (s) => !excludeIds.has(s.id) && isSentenceShortEnough(s)
  );
}

/**
 * Loads precomputed `sentence_words` rows grouped by sentenceId.
 * Queries without a giant IN(...) clause when sentenceIds is large to stay clear of
 * SQLite's bind-parameter limit.
 */
export function querySentenceWordLinks(
  db: SuraytDrizzleDb,
  sentenceIds?: readonly string[]
): Record<string, SentenceWordLink[]> {
  if (sentenceIds && sentenceIds.length === 0) return {};
  const map: Record<string, SentenceWordLink[]> = {};
  const appendRows = (
    rows: { sentenceId: string; tokenNorm: string; wordId: string | null; isCore: number }[]
  ) => {
    for (const r of rows) {
      let list = map[r.sentenceId];
      if (!list) {
        list = [];
        map[r.sentenceId] = list;
      }
      list.push({
        tokenNorm: r.tokenNorm,
        wordId: r.wordId,
        isCore: r.isCore === 1,
      });
    }
  };

  try {
    if (!sentenceIds) {
      const rows = db
        .select({
          sentenceId: sentenceWords.sentenceId,
          tokenNorm: sentenceWords.tokenNorm,
          wordId: sentenceWords.wordId,
          isCore: sentenceWords.isCore,
        })
        .from(sentenceWords)
        .all();
      appendRows(rows);
      return map;
    }

    for (const chunk of chunkArray(sentenceIds)) {
      const rows = db
        .select({
          sentenceId: sentenceWords.sentenceId,
          tokenNorm: sentenceWords.tokenNorm,
          wordId: sentenceWords.wordId,
          isCore: sentenceWords.isCore,
        })
        .from(sentenceWords)
        .where(inArray(sentenceWords.sentenceId, chunk))
        .all();
      appendRows(rows);
    }
    return map;
  } catch {
    return {};
  }
}

/**
 * Collects eligible known `word_id`s for dialogue comprehension gating:
 * - Excludes `priority_tier = 3` alphabet phonetic examples.
 * - Restricts to lessons with `order_index <= maxOrderIndex`.
 * - Requires `meaning_qualified = 1` and `repetitions >= 2` for earlier lessons
 *   (`order_index < maxOrderIndex`) to prevent shallow exposure from unlocking sentences.
 * - Allows `repetitions >= 1` for already-learned words in the current lesson plus
 *   all non-tier-3 words in the active round's `extraBatchWords`.
 */
export function queryEligibleKnownWordIds(
  db: SuraytDrizzleDb,
  maxOrderIndex: number,
  currentLessonId: string,
  extraBatchWords: readonly WordRow[] = []
): string[] {
  const rows = db
    .select({
      wordId: words.id,
      lessonId: lessonWords.lessonId,
      orderIndex: lessons.orderIndex,
      repetitions: srsCards.repetitions,
    })
    .from(srsCards)
    .innerJoin(words, eq(words.id, srsCards.itemId))
    .innerJoin(lessonWords, eq(lessonWords.wordId, words.id))
    .innerJoin(lessons, eq(lessons.id, lessonWords.lessonId))
    .where(
      and(
        eq(srsCards.itemType, "word"),
        eq(srsCards.meaningQualified, 1),
        gte(srsCards.repetitions, 1),
        ne(words.priorityTier, 3),
        lte(lessons.orderIndex, maxOrderIndex)
      )
    )
    .all();

  const knownIds = new Set<string>();
  for (const r of rows) {
    if (r.lessonId === currentLessonId || r.orderIndex === maxOrderIndex) {
      if (r.repetitions >= 1) knownIds.add(r.wordId);
    } else if (r.repetitions >= 2) {
      knownIds.add(r.wordId);
    }
  }

  for (const w of extraBatchWords) {
    if (w.priorityTier !== 3) {
      knownIds.add(w.id);
    }
  }

  return Array.from(knownIds);
}

/**
 * Collects all non-tier-3 `word_id`s taught in lessons up to `maxOrderIndex`
 * (used by phase exams to reject sentences containing unlinked or future core words).
 */
export function queryCurriculumWordIdsUpToOrder(
  db: SuraytDrizzleDb,
  maxOrderIndex: number
): string[] {
  const rows = db
    .select({ wordId: words.id })
    .from(lessonWords)
    .innerJoin(words, eq(words.id, lessonWords.wordId))
    .innerJoin(lessons, eq(lessons.id, lessonWords.lessonId))
    .where(and(ne(words.priorityTier, 3), lte(lessons.orderIndex, maxOrderIndex)))
    .all();

  return Array.from(new Set(rows.map((r) => r.wordId)));
}

export function queryLessonOrderMap(db: SuraytDrizzleDb): Record<string, number> {
  const rows = db.select({ id: lessons.id, orderIndex: lessons.orderIndex }).from(lessons).all();
  const map: Record<string, number> = {};
  for (const r of rows) {
    map[r.id] = r.orderIndex;
  }
  return map;
}

/**
 * Loads SRS summary state for dialogue sentences (itemType = "sentence").
 * Queries by itemType instead of a large IN(...) clause to stay clear of SQLite's bind limit.
 */
export function querySentenceSrsStates(
  db: SuraytDrizzleDb,
  sentenceIds?: readonly string[]
): Record<string, SentenceSrsSummary> {
  if (sentenceIds && sentenceIds.length === 0) return {};
  const filterSet = sentenceIds ? new Set(sentenceIds) : null;
  const rows = db
    .select({
      itemId: srsCards.itemId,
      status: srsCards.status,
      repetitions: srsCards.repetitions,
      lapses: srsCards.lapses,
      correctStreak: srsCards.correctStreak,
      intervalDays: srsCards.intervalDays,
    })
    .from(srsCards)
    .where(eq(srsCards.itemType, "sentence"))
    .all();

  const map: Record<string, SentenceSrsSummary> = {};
  for (const r of rows) {
    if (filterSet && !filterSet.has(r.itemId)) continue;
    map[r.itemId] = {
      status: r.status,
      repetitions: r.repetitions,
      lapses: r.lapses,
      correctStreak: r.correctStreak,
      intervalDays: r.intervalDays,
    };
  }
  return map;
}

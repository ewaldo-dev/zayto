import { and, asc, eq, inArray, isNotNull, lt } from "drizzle-orm";
import { lessons, SentenceRow, sentences, srsCards, WordRow } from "../../../db/schema";
import {
  isSentenceShortEnough,
  normalizeTokenForOverlap,
  SentenceSrsSummary,
} from "../../../engine/dialogueSelector";
import { filterEligibleDialogueSentences } from "../../../engine/sentenceEligibility";
import { SuraytDrizzleDb } from "./BaseRepository";

export function resolveParentChapterLessonId(db: SuraytDrizzleDb, lessonId: string): string | null {
  const match = /^lesson_(\d{2})[b-z]_/.exec(lessonId);
  if (!match) return null;
  const prefix = `lesson_${match[1]}_`;
  const candidates = db.select({ id: lessons.id }).from(lessons).all();
  return candidates.find((row) => row.id.startsWith(prefix))?.id ?? null;
}

export function extractNormalizedWordKeys(wordList: readonly WordRow[]): string[] {
  const keys = new Set<string>();
  for (const w of wordList) {
    const raw = w.suraytLatSearch || w.suraytLat;
    for (const part of raw.split(/[\s,.?!:;()/-]+/)) {
      const normalized = normalizeTokenForOverlap(part);
      if (normalized.length >= 2) {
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
        eq(sentences.sentenceKind, "dialogue")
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
        eq(sentences.sentenceKind, "dialogue")
      )
    )
    .all();
  const validParents = filterEligibleDialogueSentences(parentRows);
  return typeof limit === "number" ? validParents.slice(0, limit) : validParents;
}

/**
 * Loads short, eligible dialogue sentences from earlier lessons in curriculum order
 * (excluding sentences already in the current lesson pool) for unmastered fallback.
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
        eq(sentences.sentenceKind, "dialogue")
      )
    )
    .all();

  return filterEligibleDialogueSentences(rows).filter(
    (s) => !excludeIds.has(s.id) && isSentenceShortEnough(s)
  );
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

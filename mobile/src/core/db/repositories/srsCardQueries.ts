import { and, eq, gte, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { getLocalMidnight } from "../../utils/localDate";
import {
  SkillPillar,
  type SrsCardRow,
  srsCards,
  type SrsItemType,
  srsItemPillars,
} from "../../../db/schema";
import { getSrsItemPolicy, MASTERY_STABILITY_DAYS } from "../../../engine/srsItemPolicy";
import { deriveMasteryStatus, MasteryStatus } from "../../../engine/srsMastery";
import type { SuraytDrizzleDb } from "./BaseRepository";

/**
 * Cards whose content still exists. The registry reconcile keeps `archived_at` right on every
 * start, content sync, and restore, so all counters and queues read this one source.
 */
export const ACTIVE_WORD_CARD_WHERE = and(
  eq(srsCards.itemType, "word"),
  isNull(srsCards.archivedAt)
);

/** SQL twin of `isWordLearnedForCurriculum` for active words that left the "new" status. */
export const ACTIVE_LEARNED_WORD_WHERE = and(
  ACTIVE_WORD_CARD_WHERE,
  ne(srsCards.status, "new"),
  gte(srsCards.repetitions, 1),
  ne(srsCards.meaningQualified, 0)
);

export const ACTIVE_SCRIPT_CARD_WHERE = and(
  inArray(srsCards.itemType, ["letter", "vowel"]),
  isNull(srsCards.archivedAt)
);

export const ACTIVE_PARADIGM_CARD_WHERE = and(
  eq(srsCards.itemType, "conjugation"),
  isNull(srsCards.archivedAt)
);

/** Due from the start of its local day, so practising earlier than yesterday loses no day. */
export function dueOn(nowMs: number) {
  return lt(srsCards.nextReviewAt, getLocalMidnight(nowMs, 1));
}

/** Pillars passed since the last lapse, for the given items only. */
export function queryPillarsByItem(
  db: Pick<SuraytDrizzleDb, "select">,
  itemIds: readonly string[]
): Map<string, SkillPillar[]> {
  const pillarsByItem = new Map<string, SkillPillar[]>();
  if (!itemIds.length) return pillarsByItem;
  const rows = db
    .select({ itemId: srsItemPillars.itemId, skillPillar: srsItemPillars.skillPillar })
    .from(srsItemPillars)
    .where(inArray(srsItemPillars.itemId, [...itemIds]))
    .all();
  for (const row of rows) {
    const pillars = pillarsByItem.get(row.itemId) ?? [];
    pillars.push(row.skillPillar);
    pillarsByItem.set(row.itemId, pillars);
  }
  return pillarsByItem;
}

/** Number of pillars passed since the last lapse, for every item that has any. */
export function queryPillarCounts(db: Pick<SuraytDrizzleDb, "select">): Map<string, number> {
  const rows = db
    .select({ itemId: srsItemPillars.itemId, count: sql<number>`count(*)` })
    .from(srsItemPillars)
    .groupBy(srsItemPillars.itemId)
    .all();
  return new Map(rows.map((row) => [row.itemId, row.count]));
}

/** Current mastery of all words with a strong memory; other words are left out. */
export function queryStrongWordMastery(
  db: Pick<SuraytDrizzleDb, "select">,
  nowMs: number
): Map<string, MasteryStatus> {
  const cards = db
    .select()
    .from(srsCards)
    .where(and(ACTIVE_WORD_CARD_WHERE, gte(srsCards.stability, MASTERY_STABILITY_DAYS)))
    .all();
  if (!cards.length) return new Map();
  const pillarCounts = queryPillarCounts(db);
  const policy = getSrsItemPolicy("word");
  return new Map(
    cards.map((card) => [
      card.itemId,
      deriveMasteryStatus(card, pillarCounts.get(card.itemId) ?? 0, policy, nowMs),
    ])
  );
}

/** The state of an item before its first answer. */
export function buildDefaultCard(itemId: string, itemType: SrsItemType): SrsCardRow {
  return {
    itemId,
    itemType,
    status: "new",
    easinessFactor: 2.5,
    stability: 0.0,
    difficulty: 5.0,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    correctStreak: 0,
    totalReviews: 0,
    totalCorrect: 0,
    avgResponseMs: 0,
    lastReviewedAt: null,
    nextReviewAt: 0,
    meaningQualified: 0,
    archivedAt: null,
  };
}

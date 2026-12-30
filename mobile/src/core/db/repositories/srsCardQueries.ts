import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { SkillPillar, srsCards, srsItemPillars } from "../../../db/schema";
import { getSrsItemPolicy, MASTERY_STABILITY_DAYS } from "../../../engine/srsItemPolicy";
import { deriveMasteryStatus, MasteryStatus } from "../../../engine/srsMastery";
import type { SuraytDrizzleDb } from "./BaseRepository";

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
    .where(and(eq(srsCards.itemType, "word"), gte(srsCards.stability, MASTERY_STABILITY_DAYS)))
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

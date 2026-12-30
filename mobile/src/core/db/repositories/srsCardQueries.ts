import { inArray } from "drizzle-orm";
import { SkillPillar, srsItemPillars } from "../../../db/schema";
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

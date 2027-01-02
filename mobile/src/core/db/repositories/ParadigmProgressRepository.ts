import { and, asc, eq, gte, inArray, isNull } from "drizzle-orm";
import {
  paradigmFormProgress,
  type ParadigmFormProgressRow,
  srsCards,
} from "../../../db/schema";
import { BaseRepository } from "./BaseRepository";
import { ACTIVE_PARADIGM_CARD_WHERE } from "./srsCardQueries";

/**
 * Drizzle ORM repository for per-form paradigm practice progress (`paradigm_form_progress`).
 */
export class ParadigmProgressRepository extends BaseRepository {
  getFormProgress(paradigmId: string): ParadigmFormProgressRow[] {
    return this.db
      .select()
      .from(paradigmFormProgress)
      .where(eq(paradigmFormProgress.paradigmId, paradigmId))
      .orderBy(asc(paradigmFormProgress.person))
      .all();
  }

  getFormProgressBatch(paradigmIds: readonly string[]): Map<string, ParadigmFormProgressRow[]> {
    const byParadigm = new Map<string, ParadigmFormProgressRow[]>();
    if (paradigmIds.length === 0) return byParadigm;

    const rows = this.db
      .select()
      .from(paradigmFormProgress)
      .where(inArray(paradigmFormProgress.paradigmId, [...paradigmIds]))
      .orderBy(asc(paradigmFormProgress.paradigmId), asc(paradigmFormProgress.person))
      .all();

    for (const row of rows) {
      const list = byParadigm.get(row.paradigmId) ?? [];
      list.push(row);
      byParadigm.set(row.paradigmId, list);
    }
    return byParadigm;
  }

  getNextReviewAt(paradigmId: string): number | null {
    const row = this.db
      .select({ nextReviewAt: srsCards.nextReviewAt })
      .from(srsCards)
      .where(
        and(
          eq(srsCards.itemId, paradigmId),
          eq(srsCards.itemType, "conjugation"),
          isNull(srsCards.archivedAt)
        )
      )
      .get();
    return row?.nextReviewAt ?? null;
  }

  /** True after a right answer since the last reset, the rule for every learned item. */
  hasLearnedSrsCard(paradigmId: string): boolean {
    const row = this.db
      .select({ itemId: srsCards.itemId })
      .from(srsCards)
      .where(
        and(
          eq(srsCards.itemId, paradigmId),
          ACTIVE_PARADIGM_CARD_WHERE,
          gte(srsCards.repetitions, 1)
        )
      )
      .get();
    return Boolean(row);
  }
}

import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import {
  paradigmFormProgress,
  type ParadigmFormProgressRow,
  srsCards,
  studyMilestones,
} from "../../../db/schema";
import { BaseRepository } from "./BaseRepository";

const PATTERN_MILESTONE_PREFIX = "paradigm_pattern_seen_";
const DEFAULT_PATTERN_TTL_DAYS = 30;
const DAY_MS = 86_400_000;

/**
 * Drizzle ORM repository for per-form paradigm practice progress (`paradigm_form_progress`)
 * and 30-day pattern-exposure freshness for introductory grammar cards.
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

  hasActiveSrsCard(paradigmId: string): boolean {
    const row = this.db
      .select({ itemId: srsCards.itemId })
      .from(srsCards)
      .where(
        and(
          eq(srsCards.itemId, paradigmId),
          eq(srsCards.itemType, "conjugation"),
          isNull(srsCards.archivedAt)
        )
      )
      .get();
    return Boolean(row);
  }

  isPatternRecentlySeen(
    patternKey: string,
    nowMs: number = Date.now(),
    ttlDays: number = DEFAULT_PATTERN_TTL_DAYS
  ): boolean {
    const row = this.db
      .select({ completedAt: studyMilestones.completedAt })
      .from(studyMilestones)
      .where(eq(studyMilestones.key, `${PATTERN_MILESTONE_PREFIX}${patternKey}`))
      .get();
    if (!row) return false;
    return nowMs - row.completedAt < ttlDays * DAY_MS;
  }

  markPatternSeen(patternKey: string, nowMs: number = Date.now()): void {
    const key = `${PATTERN_MILESTONE_PREFIX}${patternKey}`;
    this.db
      .insert(studyMilestones)
      .values({
        key,
        status: "completed",
        bestScore: null,
        completedAt: Math.floor(nowMs),
      })
      .onConflictDoUpdate({
        target: studyMilestones.key,
        set: {
          status: "completed",
          completedAt: Math.floor(nowMs),
        },
      })
      .run();
  }
}

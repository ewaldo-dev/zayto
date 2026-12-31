import { and, eq, like, sql } from "drizzle-orm";
import { appMeta, dailyActivity, studyMilestones } from "../../../db/schema";
import { toLocalIsoDate } from "../../utils/localDate";
import { BaseRepository } from "./BaseRepository";

const READING_MILESTONE_PREFIX = "reading_";
const FIRST_COMPLETION_XP = 25;
const FIRST_COMPLETION_STUDY_SECONDS = 60;

/** Which library stories the learner has read, and where they stopped reading. */
export class ReadingProgressRepository extends BaseRepository {
  /**
   * Marks a story as read or unread and returns the XP this booked. The milestone row stays when a
   * learner undoes it, as proof that the reward was paid. `completedAt` keeps the first time,
   * because undoing and marking again is not new practice. `bestScore` follows the status, because
   * the backup signature sums scores and would otherwise miss the change.
   */
  public setReadingCompleted(readingId: string, completed: boolean, now = new Date()): number {
    if (!readingId.trim()) {
      throw new Error("readingId must be a non-empty string.");
    }
    const key = `${READING_MILESTONE_PREFIX}${readingId}`;

    return this.db.transaction((tx) => {
      const existing = tx
        .select({ key: studyMilestones.key })
        .from(studyMilestones)
        .where(eq(studyMilestones.key, key))
        .get();
      if (existing) {
        tx.update(studyMilestones)
          .set({
            status: completed ? "completed" : "in_progress",
            bestScore: completed ? 100 : 0,
          })
          .where(eq(studyMilestones.key, key))
          .run();
        return 0;
      }
      if (!completed) return 0;

      tx.insert(studyMilestones)
        .values({ key, status: "completed", bestScore: 100, completedAt: now.getTime() })
        .run();
      tx.insert(dailyActivity)
        .values({
          dateIso: toLocalIsoDate(now),
          studySeconds: FIRST_COMPLETION_STUDY_SECONDS,
          xpEarned: FIRST_COMPLETION_XP,
        })
        .onConflictDoUpdate({
          target: dailyActivity.dateIso,
          set: {
            studySeconds: sql`${dailyActivity.studySeconds} + ${FIRST_COMPLETION_STUDY_SECONDS}`,
            xpEarned: sql`${dailyActivity.xpEarned} + ${FIRST_COMPLETION_XP}`,
          },
        })
        .run();
      return FIRST_COMPLETION_XP;
    });
  }

  public getCompletedReadingIds(): Set<string> {
    const rows = this.db
      .select({ key: studyMilestones.key })
      .from(studyMilestones)
      .where(
        and(
          like(studyMilestones.key, `${READING_MILESTONE_PREFIX}%`),
          eq(studyMilestones.status, "completed")
        )
      )
      .all();
    return new Set(rows.map((row) => row.key.slice(READING_MILESTONE_PREFIX.length)));
  }

  public getReadingBookmark(readingId: string): number {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, `reading_bookmark:${readingId}`))
      .get();
    const parsed = row ? Number.parseInt(row.value, 10) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }

  public setReadingBookmark(readingId: string, paragraphIndex: number): void {
    const safeIdx = Math.max(0, Math.floor(paragraphIndex));
    const key = `reading_bookmark:${readingId}`;
    this.db
      .insert(appMeta)
      .values({ key, value: String(safeIdx) })
      .onConflictDoUpdate({ target: appMeta.key, set: { value: String(safeIdx) } })
      .run();
  }

  public getAllReadingBookmarks(): Record<string, number> {
    const rows = this.db
      .select({ key: appMeta.key, value: appMeta.value })
      .from(appMeta)
      .where(like(appMeta.key, "reading_bookmark:%"))
      .all();
    const out: Record<string, number> = {};
    for (const row of rows) {
      const id = row.key.replace(/^reading_bookmark:/, "");
      const parsed = Number.parseInt(row.value, 10);
      if (id && Number.isFinite(parsed) && parsed >= 0) {
        out[id] = parsed;
      }
    }
    return out;
  }
}

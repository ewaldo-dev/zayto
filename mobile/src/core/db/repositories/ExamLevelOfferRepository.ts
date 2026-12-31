import { eq } from "drizzle-orm";
import { appMeta } from "../../../db/schema";
import { BaseRepository } from "./BaseRepository";

export const EXAM_LEVEL_OFFER_META_KEY = "exam_level_offer_closed";

/** `app_meta` row that keeps the pass mark from being offered again after a lesson. */
export const EXAM_LEVEL_OFFER_CLOSED_ROW = { key: EXAM_LEVEL_OFFER_META_KEY, value: "1" } as const;

/**
 * Drizzle ORM repository remembering that the learner already saw the choice of the pass mark, in
 * onboarding or after the first lesson. Stays on this device: only a first lesson can offer it.
 */
export class ExamLevelOfferRepository extends BaseRepository {
  public isClosed(): boolean {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, EXAM_LEVEL_OFFER_META_KEY))
      .get();
    return row !== undefined;
  }

  public close(): void {
    this.db.insert(appMeta).values(EXAM_LEVEL_OFFER_CLOSED_ROW).onConflictDoNothing().run();
  }
}

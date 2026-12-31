import { eq } from "drizzle-orm";
import { appMeta } from "../../../db/schema";
import { BaseRepository } from "./BaseRepository";

export const EXAM_LEVEL_OFFER_META_KEY = "exam_level_offer_closed";

const WAITING = "0";
const CLOSED = "1";

/** `app_meta` row that keeps the pass mark from being offered again after a lesson. */
export const EXAM_LEVEL_OFFER_CLOSED_ROW = {
  key: EXAM_LEVEL_OFFER_META_KEY,
  value: CLOSED,
} as const;

/**
 * Drizzle ORM repository remembering whether the choice of the pass mark still waits after the
 * first lesson, or was already seen there or in onboarding. No row means that no first lesson was
 * passed since the choice exists. Stays on this device.
 */
export class ExamLevelOfferRepository extends BaseRepository {
  private readValue(): string | undefined {
    return this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, EXAM_LEVEL_OFFER_META_KEY))
      .get()?.value;
  }

  public isClosed(): boolean {
    return this.readValue() === CLOSED;
  }

  public isWaiting(): boolean {
    return this.readValue() === WAITING;
  }

  /** Never reopens a choice that was already seen. */
  public markWaiting(): void {
    this.db
      .insert(appMeta)
      .values({ key: EXAM_LEVEL_OFFER_META_KEY, value: WAITING })
      .onConflictDoNothing()
      .run();
  }

  public close(): void {
    this.db
      .insert(appMeta)
      .values(EXAM_LEVEL_OFFER_CLOSED_ROW)
      .onConflictDoUpdate({ target: appMeta.key, set: { value: CLOSED } })
      .run();
  }
}

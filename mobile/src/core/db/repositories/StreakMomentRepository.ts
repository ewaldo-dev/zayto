import { eq } from "drizzle-orm";
import { appMeta } from "../../../db/schema";
import { toDayNumber } from "../../../engine/streakModel";
import { BaseRepository } from "./BaseRepository";

export const STREAK_MOMENT_META_KEY = "streak_moment_shown_on";

/**
 * Drizzle ORM repository remembering the local day the streak screen was last shown. The streak
 * itself is never stored (ADR-026). Stays on this device.
 */
export class StreakMomentRepository extends BaseRepository {
  /** `YYYY-MM-DD`, or null when it was never shown or the stored value is no date. */
  public getLastShownIso(): string | null {
    const value = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, STREAK_MOMENT_META_KEY))
      .get()?.value;
    return value && toDayNumber(value) !== null ? value : null;
  }

  public markShown(dateIso: string): void {
    this.db
      .insert(appMeta)
      .values({ key: STREAK_MOMENT_META_KEY, value: dateIso })
      .onConflictDoUpdate({ target: appMeta.key, set: { value: dateIso } })
      .run();
  }
}

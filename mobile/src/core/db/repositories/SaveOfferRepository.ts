import { eq } from "drizzle-orm";
import { appMeta } from "../../../db/schema";
import { SAVE_OFFER_META_KEY } from "../../backup/progressBackupModel";
import { BaseRepository } from "./BaseRepository";

export interface SaveOfferState {
  shownCount: number;
  lastShownAtMs: number | null;
}

function coerceSaveOfferState(raw: string | undefined): SaveOfferState {
  try {
    const parsed = JSON.parse(raw ?? "{}") as Partial<SaveOfferState> | null;
    const count = parsed?.shownCount;
    const shownAt = parsed?.lastShownAtMs;
    return {
      shownCount:
        typeof count === "number" && Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0,
      lastShownAtMs: typeof shownAt === "number" && Number.isFinite(shownAt) ? shownAt : null,
    };
  } catch {
    return { shownCount: 0, lastShownAtMs: null };
  }
}

/**
 * Drizzle ORM repository remembering how often the full-screen save offer was shown.
 * Stays on this device: after a reinstall the file link is gone, so asking again is useful.
 */
export class SaveOfferRepository extends BaseRepository {
  public getState(): SaveOfferState {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, SAVE_OFFER_META_KEY))
      .get();
    return coerceSaveOfferState(row?.value);
  }

  public recordShown(nowMs: number = Date.now()): SaveOfferState {
    const state = { shownCount: this.getState().shownCount + 1, lastShownAtMs: nowMs };
    const value = JSON.stringify(state);
    this.db
      .insert(appMeta)
      .values({ key: SAVE_OFFER_META_KEY, value })
      .onConflictDoUpdate({ target: appMeta.key, set: { value } })
      .run();
    return state;
  }
}

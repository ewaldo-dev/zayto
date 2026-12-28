import { eq } from "drizzle-orm";
import { appMeta } from "../../../db/schema";
import { BaseRepository } from "./BaseRepository";

export const STORE_REVIEW_META_KEY = "store_review_state";

export interface StoreReviewState {
  lastPromptedAtMs: number | null;
  promptCount: number;
  manualReviewOpenedAtMs: number | null;
}

const DEFAULT_STORE_REVIEW_STATE: StoreReviewState = {
  lastPromptedAtMs: null,
  promptCount: 0,
  manualReviewOpenedAtMs: null,
};

function isFiniteTimestamp(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function coerceStoreReviewState(raw: string | undefined): StoreReviewState {
  if (!raw) return { ...DEFAULT_STORE_REVIEW_STATE };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return { ...DEFAULT_STORE_REVIEW_STATE };
    }
    const obj = parsed as Record<string, unknown>;
    const promptCount =
      typeof obj.promptCount === "number" && Number.isFinite(obj.promptCount)
        ? Math.max(0, Math.floor(obj.promptCount))
        : 0;
    return {
      lastPromptedAtMs: isFiniteTimestamp(obj.lastPromptedAtMs) ? obj.lastPromptedAtMs : null,
      promptCount,
      manualReviewOpenedAtMs: isFiniteTimestamp(obj.manualReviewOpenedAtMs)
        ? obj.manualReviewOpenedAtMs
        : null,
    };
  } catch {
    return { ...DEFAULT_STORE_REVIEW_STATE };
  }
}

/**
 * Drizzle ORM repository for persisting in-app store review cooldown state in `app_meta`.
 */
export class StoreReviewRepository extends BaseRepository {
  public getState(): StoreReviewState {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, STORE_REVIEW_META_KEY))
      .get();
    return coerceStoreReviewState(row?.value);
  }

  private saveState(state: StoreReviewState): StoreReviewState {
    const value = JSON.stringify(state);
    this.db
      .insert(appMeta)
      .values({ key: STORE_REVIEW_META_KEY, value })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value },
      })
      .run();
    return state;
  }

  public recordPromptShown(nowMs: number = Date.now()): StoreReviewState {
    const current = this.getState();
    return this.saveState({
      ...current,
      lastPromptedAtMs: nowMs,
      promptCount: current.promptCount + 1,
    });
  }

  public recordManualReviewOpened(nowMs: number = Date.now()): StoreReviewState {
    const current = this.getState();
    return this.saveState({
      ...current,
      lastPromptedAtMs: nowMs,
      manualReviewOpenedAtMs: nowMs,
    });
  }
}

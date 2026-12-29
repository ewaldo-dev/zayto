import type { SaveOfferState } from "../../../core/db/repositories/SaveOfferRepository";
import { STORE_REVIEW_QUIET_MS } from "../../store-review/model/storeReviewPolicy";

export const MAX_SAVE_OFFERS = 2;
export const SAVE_OFFER_REPEAT_MS = 24 * 60 * 60 * 1000;

export interface SaveOfferInput {
  supported: boolean;
  lastReviewPromptAtMs: number | null;
  hasPassedExam: boolean;
  state: SaveOfferState;
  nowMs: number;
}

/**
 * Decides whether the full-screen save offer may open now: once after a completed session that
 * did not already open the reminder offer, and once more after "Later" when a day has passed and
 * an exam was passed.
 */
export function shouldShowSaveOffer(input: SaveOfferInput): boolean {
  const { state, nowMs, lastReviewPromptAtMs } = input;
  if (!input.supported) return false;
  if (lastReviewPromptAtMs !== null && nowMs - lastReviewPromptAtMs < STORE_REVIEW_QUIET_MS) {
    return false;
  }
  if (state.shownCount === 0) return true;
  if (state.shownCount >= MAX_SAVE_OFFERS) return false;
  return input.hasPassedExam && nowMs - (state.lastShownAtMs ?? 0) >= SAVE_OFFER_REPEAT_MS;
}

/**
 * Keeps the dashboard notice quiet while the first offer is coming up or was just shown, and for
 * a day after the reminder offer, because the save offer normally follows the next session.
 */
export function isBackupNoticeOnHold(
  state: SaveOfferState,
  isArmed: boolean,
  lastReminderOfferAtMs: number | null,
  nowMs: number = Date.now()
): boolean {
  if (state.shownCount === 0) {
    return isArmed || nowMs - (lastReminderOfferAtMs ?? 0) < SAVE_OFFER_REPEAT_MS;
  }
  return nowMs - (state.lastShownAtMs ?? 0) < SAVE_OFFER_REPEAT_MS;
}

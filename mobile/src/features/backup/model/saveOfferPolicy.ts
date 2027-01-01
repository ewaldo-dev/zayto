import type { SaveOfferState } from "../../../core/db/repositories/SaveOfferRepository";
import { isReviewRequestRecent, isWithinWindow } from "../../store-review/model/storeReviewPolicy";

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
 * Decides whether the full-screen save offer may open now: once after a practice session that
 * did not already open the reminder offer, and once more after "Later" when a day has passed and
 * an exam was passed.
 */
export function shouldShowSaveOffer(input: SaveOfferInput): boolean {
  const { state, nowMs, lastReviewPromptAtMs } = input;
  if (!input.supported) return false;
  if (isReviewRequestRecent(lastReviewPromptAtMs, nowMs)) return false;
  if (state.shownCount === 0) return true;
  if (state.shownCount >= MAX_SAVE_OFFERS) return false;
  return input.hasPassedExam && nowMs - (state.lastShownAtMs ?? 0) >= SAVE_OFFER_REPEAT_MS;
}

export interface BackupNoticeHoldInput {
  state: SaveOfferState;
  isArmed: boolean;
  lastReminderOfferAtMs: number | null;
  postponedAtMs: number | null;
}

/**
 * Keeps the dashboard notice quiet while the first offer is coming up or was just shown, and for
 * a day after the reminder offer or after the save offer had to wait, because it normally follows
 * a next session.
 */
export function isBackupNoticeOnHold(
  { state, isArmed, lastReminderOfferAtMs, postponedAtMs }: BackupNoticeHoldInput,
  nowMs: number = Date.now()
): boolean {
  const isWithinLastDay = (atMs: number | null) =>
    isWithinWindow(atMs, nowMs, SAVE_OFFER_REPEAT_MS);
  if (state.shownCount > 0) return isWithinLastDay(state.lastShownAtMs);
  return isArmed || isWithinLastDay(lastReminderOfferAtMs) || isWithinLastDay(postponedAtMs);
}

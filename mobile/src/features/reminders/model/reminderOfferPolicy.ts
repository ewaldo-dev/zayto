import type { ReminderState } from "../../../core/db/repositories/ReminderRepository";
import { STORE_REVIEW_QUIET_MS } from "../../store-review/model/storeReviewPolicy";

export const MAX_REMINDER_OFFERS = 2;
export const REMINDER_OFFER_REPEAT_MS = 7 * 24 * 60 * 60 * 1000;
export const REMINDER_OFFER_REPEAT_ACTIVE_DAYS = 3;

export interface ReminderOfferInput {
  state: ReminderState;
  /** Distinct active days after the day of the last offer; earlier days never count. */
  activeDaysSinceOffer: number;
  lastReviewPromptAtMs: number | null;
  nowMs: number;
}

/**
 * Decides whether the reminder offer may open after a passed session: once, and once more after
 * "Later" when a week has passed and the learner was active on three new days.
 */
export function shouldShowReminderOffer(input: ReminderOfferInput): boolean {
  const { state, nowMs, lastReviewPromptAtMs } = input;
  if (state.isOfferClosed || state.offerCount >= MAX_REMINDER_OFFERS) return false;
  if (lastReviewPromptAtMs !== null && nowMs - lastReviewPromptAtMs < STORE_REVIEW_QUIET_MS) {
    return false;
  }
  if (state.offerCount === 0) return true;
  return (
    nowMs - (state.lastOfferedAtMs ?? 0) >= REMINDER_OFFER_REPEAT_MS &&
    input.activeDaysSinceOffer >= REMINDER_OFFER_REPEAT_ACTIVE_DAYS
  );
}

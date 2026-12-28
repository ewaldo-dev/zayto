import type { StoreReviewState } from "../../../core/db/repositories/StoreReviewRepository";

export const MIN_ACTIVE_LEARNING_DAYS = 3;
export const STORE_REVIEW_COOLDOWN_MS = 90 * 24 * 60 * 60 * 1000;
export const MAX_STORE_REVIEW_PROMPTS = 2;
export const LEVEL_UP_SUPPRESSION_MS = 30 * 1000;
export const STORE_REVIEW_PROMPT_DELAY_MS = 1400;

export type StoreReviewPeakMoment =
  | "script_phase_exam_passed"
  | "chapter_or_phase_exam_passed"
  | "chapter_story_perfect"
  | "script_lesson_s6_passed"
  | "srs_all_due_streak";

export type StoreReviewEligibilityReason =
  | "eligible"
  | "web_platform"
  | "level_up_active"
  | "level_up_recent"
  | "feedback_modal_open"
  | "feedback_submitted"
  | "insufficient_active_days"
  | "max_prompts_reached"
  | "cooldown_active";

export interface StoreReviewEligibilityInput {
  platform: string;
  nowMs: number;
  isLevelUpActive: boolean;
  lastLevelUpActiveAtMs: number | null;
  feedbackModalOpen: boolean;
  feedbackSubmittedThisSession: boolean;
  activeLearningDays: number;
  reviewState: StoreReviewState;
}

export interface StoreReviewEligibilityResult {
  eligible: boolean;
  reason: StoreReviewEligibilityReason;
}

/**
 * Pure policy gate for native in-app store review prompts.
 * Separates the relationship gate (active learning days) and UX suppression rules
 * from the Peak-End trigger screens.
 */
export function evaluateStoreReviewEligibility(
  input: StoreReviewEligibilityInput
): StoreReviewEligibilityResult {
  if (input.platform === "web") {
    return { eligible: false, reason: "web_platform" };
  }
  if (input.isLevelUpActive) {
    return { eligible: false, reason: "level_up_active" };
  }
  if (
    input.lastLevelUpActiveAtMs !== null &&
    input.nowMs - input.lastLevelUpActiveAtMs < LEVEL_UP_SUPPRESSION_MS
  ) {
    return { eligible: false, reason: "level_up_recent" };
  }
  if (input.feedbackModalOpen) {
    return { eligible: false, reason: "feedback_modal_open" };
  }
  if (input.feedbackSubmittedThisSession) {
    return { eligible: false, reason: "feedback_submitted" };
  }
  if (input.activeLearningDays < MIN_ACTIVE_LEARNING_DAYS) {
    return { eligible: false, reason: "insufficient_active_days" };
  }
  if (input.reviewState.promptCount >= MAX_STORE_REVIEW_PROMPTS) {
    return { eligible: false, reason: "max_prompts_reached" };
  }

  const lastInteractionMs = Math.max(
    input.reviewState.lastPromptedAtMs ?? -1,
    input.reviewState.manualReviewOpenedAtMs ?? -1
  );
  if (lastInteractionMs >= 0 && input.nowMs - lastInteractionMs < STORE_REVIEW_COOLDOWN_MS) {
    return { eligible: false, reason: "cooldown_active" };
  }

  return { eligible: true, reason: "eligible" };
}

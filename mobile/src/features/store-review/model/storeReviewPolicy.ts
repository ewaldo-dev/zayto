import type { StoreReviewState } from "../../../core/db/repositories/StoreReviewRepository";

export const MIN_ACTIVE_LEARNING_DAYS = 3;
export const STORE_REVIEW_COOLDOWN_MS = 90 * 24 * 60 * 60 * 1000;
export const MAX_STORE_REVIEW_PROMPTS = 2;
export const LEVEL_UP_SUPPRESSION_MS = 30 * 1000;
export const STORE_REVIEW_PROMPT_DELAY_MS = 1400;
/** Other offers stay quiet this long, so a review request is never followed by a question. */
export const STORE_REVIEW_QUIET_MS = 10 * 60 * 1000;

/** A time in the future comes from a clock that ran ahead, so it keeps nothing quiet. */
export function isWithinWindow(atMs: number | null, nowMs: number, windowMs: number): boolean {
  if (atMs === null) return false;
  const elapsedMs = nowMs - atMs;
  return elapsedMs >= 0 && elapsedMs < windowMs;
}

export function isReviewRequestRecent(lastPromptAtMs: number | null, nowMs: number): boolean {
  return isWithinWindow(lastPromptAtMs, nowMs, STORE_REVIEW_QUIET_MS);
}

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

export interface StoreReviewBranding {
  storeName: string;
  inStorePhrase: string;
  ctaTitle: string;
  ctaSubtitle: string;
}

export const STORE_REVIEW_CTA_SUBTITLE_NL = "Helpt anderen om deze gratis Surayt-app te vinden";

/**
 * Pure platform-dependent Dutch store branding and manual CTA copy.
 * Keeps store names out of JSX and ensures correct Dutch grammar per platform.
 */
export function getStoreReviewBrandingForPlatform(platform: string): StoreReviewBranding {
  const isIos = platform === "ios";
  const storeName = isIos ? "App Store" : "Google Play";
  const inStorePhrase = isIos ? "in de App Store" : "in Google Play";
  return {
    storeName,
    inStorePhrase,
    ctaTitle: `Beoordeel Zayto ${inStorePhrase}`,
    ctaSubtitle: STORE_REVIEW_CTA_SUBTITLE_NL,
  };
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
  if (isWithinWindow(input.lastLevelUpActiveAtMs, input.nowMs, LEVEL_UP_SUPPRESSION_MS)) {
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

  const { lastPromptedAtMs, manualReviewOpenedAtMs } = input.reviewState;
  const isCoolingDown = [lastPromptedAtMs, manualReviewOpenedAtMs].some((atMs) =>
    isWithinWindow(atMs, input.nowMs, STORE_REVIEW_COOLDOWN_MS)
  );
  if (isCoolingDown) {
    return { eligible: false, reason: "cooldown_active" };
  }

  return { eligible: true, reason: "eligible" };
}

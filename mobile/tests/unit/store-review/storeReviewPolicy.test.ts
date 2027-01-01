import {
  evaluateStoreReviewEligibility,
  isReviewRequestRecent,
  getStoreReviewBrandingForPlatform,
  LEVEL_UP_SUPPRESSION_MS,
  MAX_STORE_REVIEW_PROMPTS,
  MIN_ACTIVE_LEARNING_DAYS,
  STORE_REVIEW_COOLDOWN_MS,
  STORE_REVIEW_QUIET_MS,
  STORE_REVIEW_CTA_SUBTITLE_NL,
  StoreReviewEligibilityInput,
} from "../../../src/features/store-review/model/storeReviewPolicy";

const BASE_NOW_MS = 1_800_000_000_000;

function makeInput(
  overrides: Partial<StoreReviewEligibilityInput> = {}
): StoreReviewEligibilityInput {
  return {
    platform: "android",
    nowMs: BASE_NOW_MS,
    isLevelUpActive: false,
    lastLevelUpActiveAtMs: null,
    feedbackModalOpen: false,
    feedbackSubmittedThisSession: false,
    activeLearningDays: MIN_ACTIVE_LEARNING_DAYS,
    reviewState: {
      lastPromptedAtMs: null,
      promptCount: 0,
      manualReviewOpenedAtMs: null,
    },
    ...overrides,
  };
}

describe("evaluateStoreReviewEligibility", () => {
  test("allows prompt when all relationship, cooldown, and UX guards pass", () => {
    expect(evaluateStoreReviewEligibility(makeInput())).toEqual({
      eligible: true,
      reason: "eligible",
    });
  });

  test("blocks on web platform", () => {
    expect(evaluateStoreReviewEligibility(makeInput({ platform: "web" }))).toEqual({
      eligible: false,
      reason: "web_platform",
    });
  });

  test("blocks when level-up modal is active or happened within suppression window", () => {
    expect(evaluateStoreReviewEligibility(makeInput({ isLevelUpActive: true }))).toEqual({
      eligible: false,
      reason: "level_up_active",
    });
    expect(
      evaluateStoreReviewEligibility(
        makeInput({ lastLevelUpActiveAtMs: BASE_NOW_MS - LEVEL_UP_SUPPRESSION_MS + 1 })
      )
    ).toEqual({
      eligible: false,
      reason: "level_up_recent",
    });
    expect(
      evaluateStoreReviewEligibility(
        makeInput({ lastLevelUpActiveAtMs: BASE_NOW_MS - LEVEL_UP_SUPPRESSION_MS })
      )
    ).toEqual({
      eligible: true,
      reason: "eligible",
    });
  });

  test("blocks when feedback modal is open or feedback was submitted this session", () => {
    expect(evaluateStoreReviewEligibility(makeInput({ feedbackModalOpen: true }))).toEqual({
      eligible: false,
      reason: "feedback_modal_open",
    });
    expect(
      evaluateStoreReviewEligibility(makeInput({ feedbackSubmittedThisSession: true }))
    ).toEqual({
      eligible: false,
      reason: "feedback_submitted",
    });
  });

  test("enforces minimum active learning days relationship gate", () => {
    expect(
      evaluateStoreReviewEligibility(
        makeInput({ activeLearningDays: MIN_ACTIVE_LEARNING_DAYS - 1 })
      )
    ).toEqual({
      eligible: false,
      reason: "insufficient_active_days",
    });
  });

  test("enforces hard maximum prompt count", () => {
    expect(
      evaluateStoreReviewEligibility(
        makeInput({
          reviewState: {
            lastPromptedAtMs: BASE_NOW_MS - STORE_REVIEW_COOLDOWN_MS * 2,
            promptCount: MAX_STORE_REVIEW_PROMPTS,
            manualReviewOpenedAtMs: null,
          },
        })
      )
    ).toEqual({
      eligible: false,
      reason: "max_prompts_reached",
    });
  });

  test("enforces 90-day cooldown for both automatic prompts and manual store opens", () => {
    expect(
      evaluateStoreReviewEligibility(
        makeInput({
          reviewState: {
            lastPromptedAtMs: BASE_NOW_MS - STORE_REVIEW_COOLDOWN_MS + 1000,
            promptCount: 1,
            manualReviewOpenedAtMs: null,
          },
        })
      )
    ).toEqual({
      eligible: false,
      reason: "cooldown_active",
    });

    expect(
      evaluateStoreReviewEligibility(
        makeInput({
          reviewState: {
            lastPromptedAtMs: null,
            promptCount: 0,
            manualReviewOpenedAtMs: BASE_NOW_MS - STORE_REVIEW_COOLDOWN_MS + 1000,
          },
        })
      )
    ).toEqual({
      eligible: false,
      reason: "cooldown_active",
    });

    expect(
      evaluateStoreReviewEligibility(
        makeInput({
          reviewState: {
            lastPromptedAtMs: BASE_NOW_MS - STORE_REVIEW_COOLDOWN_MS,
            promptCount: 1,
            manualReviewOpenedAtMs: BASE_NOW_MS - STORE_REVIEW_COOLDOWN_MS,
          },
        })
      )
    ).toEqual({
      eligible: true,
      reason: "eligible",
    });
  });
});

describe("getStoreReviewBrandingForPlatform", () => {
  test("returns Google Play branding with correct Dutch grammar on Android", () => {
    expect(getStoreReviewBrandingForPlatform("android")).toEqual({
      storeName: "Google Play",
      inStorePhrase: "in Google Play",
      ctaTitle: "Beoordeel Zayto in Google Play",
      ctaSubtitle: STORE_REVIEW_CTA_SUBTITLE_NL,
    });
  });

  test("returns App Store branding with correct Dutch grammar on iOS", () => {
    expect(getStoreReviewBrandingForPlatform("ios")).toEqual({
      storeName: "App Store",
      inStorePhrase: "in de App Store",
      ctaTitle: "Beoordeel Zayto in de App Store",
      ctaSubtitle: STORE_REVIEW_CTA_SUBTITLE_NL,
    });
  });

  test("ignores times in the future, but still honours a real one next to them", () => {
    const future = BASE_NOW_MS + 1;
    const evaluate = (lastPromptedAtMs: number, manualReviewOpenedAtMs: number) =>
      evaluateStoreReviewEligibility(
        makeInput({
          lastLevelUpActiveAtMs: future,
          reviewState: { lastPromptedAtMs, promptCount: 1, manualReviewOpenedAtMs },
        })
      ).reason;
    expect(evaluate(future, future)).toBe("eligible");
    expect(evaluate(BASE_NOW_MS - 1, future)).toBe("cooldown_active");
    expect(evaluate(future, BASE_NOW_MS - 1)).toBe("cooldown_active");
  });

  test.each([
    [null, false],
    [Number.NaN, false],
    [BASE_NOW_MS + 1, false],
    [BASE_NOW_MS, true],
    [BASE_NOW_MS - STORE_REVIEW_QUIET_MS + 1, true],
    [BASE_NOW_MS - STORE_REVIEW_QUIET_MS, false],
  ])("a review request at %s is recent: %s", (atMs, expected) => {
    expect(isReviewRequestRecent(atMs, BASE_NOW_MS)).toBe(expected);
  });
});

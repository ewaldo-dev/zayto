import {
  isBackupNoticeOnHold,
  SAVE_OFFER_REPEAT_MS,
  SaveOfferInput,
  shouldShowSaveOffer,
  STORE_REVIEW_QUIET_MS,
} from "../../../src/features/backup/model/saveOfferPolicy";

const NOW = 2_000_000_000_000;
const DAY_AGO = NOW - SAVE_OFFER_REPEAT_MS;

function makeInput(overrides: Partial<SaveOfferInput> = {}): SaveOfferInput {
  return {
    supported: true,
    armed: true,
    hasSavedFile: false,
    isLevelUpActive: false,
    lastReviewPromptAtMs: null,
    hasPassedExam: false,
    state: { shownCount: 0, lastShownAtMs: null },
    nowMs: NOW,
    ...overrides,
  };
}

describe("saveOfferPolicy", () => {
  test("shows the offer after the first completed session", () => {
    expect(shouldShowSaveOffer(makeInput())).toBe(true);
  });

  test.each<[string, Partial<SaveOfferInput>]>([
    ["on unsupported platforms", { supported: false }],
    ["without a new completed session", { armed: false }],
    ["when a file is already linked", { hasSavedFile: true }],
    ["during a level-up", { isLevelUpActive: true }],
    ["right after a review request", { lastReviewPromptAtMs: NOW - STORE_REVIEW_QUIET_MS + 1 }],
  ])("stays quiet %s", (_label, overrides) => {
    expect(shouldShowSaveOffer(makeInput(overrides))).toBe(false);
  });

  test("asks once more only after a day and a passed exam", () => {
    const later = { shownCount: 1, lastShownAtMs: DAY_AGO };
    expect(shouldShowSaveOffer(makeInput({ state: later, hasPassedExam: true }))).toBe(true);
    expect(shouldShowSaveOffer(makeInput({ state: later }))).toBe(false);
    expect(
      shouldShowSaveOffer(
        makeInput({ state: { shownCount: 1, lastShownAtMs: DAY_AGO + 1 }, hasPassedExam: true })
      )
    ).toBe(false);
    expect(
      shouldShowSaveOffer(makeInput({ state: { ...later, shownCount: 2 }, hasPassedExam: true }))
    ).toBe(false);
  });

  test("holds the dashboard notice only for an offer that is coming up or was just shown", () => {
    const never = { shownCount: 0, lastShownAtMs: null };
    expect(isBackupNoticeOnHold(never, true, null, NOW)).toBe(true);
    expect(isBackupNoticeOnHold(never, false, null, NOW)).toBe(false);
    expect(isBackupNoticeOnHold({ shownCount: 1, lastShownAtMs: NOW - 1 }, false, null, NOW)).toBe(
      true
    );
    expect(isBackupNoticeOnHold({ shownCount: 1, lastShownAtMs: DAY_AGO }, true, null, NOW)).toBe(
      false
    );
  });
  test("holds the dashboard notice for a day after the reminder offer", () => {
    const never = { shownCount: 0, lastShownAtMs: null };
    expect(isBackupNoticeOnHold(never, false, NOW - 1, NOW)).toBe(true);
    expect(isBackupNoticeOnHold(never, false, DAY_AGO, NOW)).toBe(false);
  });
});

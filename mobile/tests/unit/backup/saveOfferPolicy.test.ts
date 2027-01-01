import {
  BackupNoticeHoldInput,
  isBackupNoticeOnHold,
  SAVE_OFFER_REPEAT_MS,
  SaveOfferInput,
  shouldShowSaveOffer,
} from "../../../src/features/backup/model/saveOfferPolicy";
import { STORE_REVIEW_QUIET_MS } from "../../../src/features/store-review/model/storeReviewPolicy";

const NOW = 2_000_000_000_000;
const DAY_AGO = NOW - SAVE_OFFER_REPEAT_MS;

function makeInput(overrides: Partial<SaveOfferInput> = {}): SaveOfferInput {
  return {
    supported: true,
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
    ["right after a review request", { lastReviewPromptAtMs: NOW - STORE_REVIEW_QUIET_MS + 1 }],
  ])("stays quiet %s", (_label, overrides) => {
    expect(shouldShowSaveOffer(makeInput(overrides))).toBe(false);
  });

  test("a review request in the future, from a clock that ran ahead, blocks nothing", () => {
    expect(shouldShowSaveOffer(makeInput({ lastReviewPromptAtMs: NOW + 1 }))).toBe(true);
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

  describe("the dashboard notice", () => {
    const isOnHold = (overrides: Partial<BackupNoticeHoldInput>) =>
      isBackupNoticeOnHold(
        {
          state: { shownCount: 0, lastShownAtMs: null },
          isArmed: false,
          lastReminderOfferAtMs: null,
          postponedAtMs: null,
          ...overrides,
        },
        NOW
      );

    test("waits only for an offer that is coming up or was just shown", () => {
      expect(isOnHold({ isArmed: true })).toBe(true);
      expect(isOnHold({})).toBe(false);
      expect(isOnHold({ state: { shownCount: 1, lastShownAtMs: NOW - 1 } })).toBe(true);
      const dayAgo = { shownCount: 1, lastShownAtMs: DAY_AGO };
      expect(isOnHold({ state: dayAgo, isArmed: true, postponedAtMs: NOW - 1 })).toBe(false);
    });

    test.each(["lastReminderOfferAtMs", "postponedAtMs"] as const)(
      "waits for a day after %s, but not for a time in the future",
      (key) => {
        expect(isOnHold({ [key]: NOW })).toBe(true);
        expect(isOnHold({ [key]: DAY_AGO + 1 })).toBe(true);
        expect(isOnHold({ [key]: DAY_AGO })).toBe(false);
        expect(isOnHold({ [key]: NOW + 1 })).toBe(false);
      }
    );
  });
});

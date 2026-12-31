import {
  resolveOnboardingDraft,
  resolveOnboardingMicChoice,
  resolveOnboardingSpeakingMode,
} from "../../../src/features/onboarding/model/onboardingPreferencesModel";

describe("onboardingPreferencesModel", () => {
  describe("resolveOnboardingDraft", () => {
    const START = {
      stepIndex: 0,
      profile: "beginner",
      dailyGoal: "calm",
      examLevel: "normal",
      optedSilentOnMicStep: false,
    } as const;
    const NATIVE_FLOW = { stepCount: 5, profileStepIndex: 2, isWeb: false };
    const WEB_FLOW = { stepCount: 4, profileStepIndex: 1, isWeb: true };
    const read = (draft: unknown, flow = NATIVE_FLOW) =>
      resolveOnboardingDraft(draft, flow, { dailyGoal: "calm", examLevel: "normal" });

    test("starts fresh without a draft and drops fields it does not know", () => {
      expect(read(null)).toEqual(START);
      expect(read({ ...START, stepIndex: 3, autoPlay: false })).toEqual({ ...START, stepIndex: 3 });
    });

    test.each([
      [9, 4],
      [-2, 0],
      ["ready", 0],
      [Number.NaN, 0],
      [undefined, 0],
    ])("step %p becomes step %p", (stepIndex, expected) => {
      expect(read({ ...START, stepIndex }).stepIndex).toBe(expected);
    });

    test("replaces missing and unknown choices with the defaults", () => {
      expect(read({ profile: "x", dailyGoal: 3, examLevel: "hard" })).toEqual(START);
    });

    test.each([
      [undefined, undefined],
      ["yes", undefined],
      [true, true],
      [false, false],
    ])("a returning choice of %p is read as %p", (isReturning, expected) => {
      expect(read({ ...START, isReturning }).isReturning).toBe(expected);
    });

    test("a returning learner goes on at the restore step and never past it", () => {
      expect(read({ ...START, stepIndex: 3, isReturning: true }).stepIndex).toBe(3);
      expect(read({ ...START, stepIndex: 4, isReturning: true }).stepIndex).toBe(3);
      expect(read({ ...START, stepIndex: 4, isReturning: false }).stepIndex).toBe(4);
    });

    test("web has no restore step, so it goes back to the starting point", () => {
      expect(read({ ...START, stepIndex: 2, isReturning: true }, WEB_FLOW)).toMatchObject({
        stepIndex: 1,
        isReturning: false,
      });
      expect(read({ ...START, stepIndex: 2 }, WEB_FLOW)).toMatchObject({
        stepIndex: 2,
        isReturning: false,
      });
    });
  });

  describe("resolveOnboardingMicChoice", () => {
    test("prioritizes explicit silent opt-out even when OS microphone permission is already granted", () => {
      expect(
        resolveOnboardingMicChoice({
          micStatus: "granted",
          optedSilentOnMicStep: true,
        })
      ).toBe("silent");
    });

    test("returns granted when mic is granted and user did not opt silent", () => {
      expect(
        resolveOnboardingMicChoice({
          micStatus: "granted",
          optedSilentOnMicStep: false,
        })
      ).toBe("granted");
    });

    test("returns denied when mic is denied and user did not opt silent", () => {
      expect(
        resolveOnboardingMicChoice({
          micStatus: "denied",
          optedSilentOnMicStep: false,
        })
      ).toBe("denied");
    });

    test("returns undecided when mic is idle or requesting and user did not opt silent", () => {
      expect(
        resolveOnboardingMicChoice({
          micStatus: "idle",
          optedSilentOnMicStep: false,
        })
      ).toBe("undecided");
      expect(
        resolveOnboardingMicChoice({
          micStatus: "requesting",
          optedSilentOnMicStep: false,
        })
      ).toBe("undecided");
    });
  });

  describe("resolveOnboardingSpeakingMode", () => {
    test("turns speaking on for every learner who granted the microphone", () => {
      expect(resolveOnboardingSpeakingMode({ isWeb: false, micChoice: "granted" })).toBe("all");
    });

    test.each(["silent", "denied", "undecided"] as const)(
      "stays silent on native when the mic choice is %s",
      (micChoice) => {
        expect(resolveOnboardingSpeakingMode({ isWeb: false, micChoice })).toBe("silent");
      }
    );

    test("returns all on web since the native mic step is skipped", () => {
      expect(resolveOnboardingSpeakingMode({ isWeb: true, micChoice: "undecided" })).toBe("all");
    });
  });
});

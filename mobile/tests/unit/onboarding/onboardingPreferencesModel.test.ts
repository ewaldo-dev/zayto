import {
  resolveOnboardingMicChoice,
  resolveOnboardingSpeakingMode,
} from "../../../src/features/onboarding/model/onboardingPreferencesModel";

describe("onboardingPreferencesModel", () => {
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
    test("returns silent for heritage profile regardless of mic choice or platform", () => {
      expect(
        resolveOnboardingSpeakingMode({
          isWeb: false,
          micChoice: "granted",
          profile: "heritage",
        })
      ).toBe("silent");
      expect(
        resolveOnboardingSpeakingMode({
          isWeb: true,
          micChoice: "undecided",
          profile: "heritage",
        })
      ).toBe("silent");
    });

    test("returns all on native only when microphone was granted for beginner or reader", () => {
      expect(
        resolveOnboardingSpeakingMode({
          isWeb: false,
          micChoice: "granted",
          profile: "beginner",
        })
      ).toBe("all");
      expect(
        resolveOnboardingSpeakingMode({
          isWeb: false,
          micChoice: "granted",
          profile: "reader",
        })
      ).toBe("all");
    });

    test("returns silent on native when user opted silent, denied mic, or skipped undecided", () => {
      for (const micChoice of ["silent", "denied", "undecided"] as const) {
        expect(
          resolveOnboardingSpeakingMode({
            isWeb: false,
            micChoice,
            profile: "beginner",
          })
        ).toBe("silent");
        expect(
          resolveOnboardingSpeakingMode({
            isWeb: false,
            micChoice,
            profile: "reader",
          })
        ).toBe("silent");
      }
    });

    test("returns all on web for beginner and reader since native mic step is skipped", () => {
      expect(
        resolveOnboardingSpeakingMode({
          isWeb: true,
          micChoice: "undecided",
          profile: "beginner",
        })
      ).toBe("all");
      expect(
        resolveOnboardingSpeakingMode({
          isWeb: true,
          micChoice: "undecided",
          profile: "reader",
        })
      ).toBe("all");
    });
  });
});

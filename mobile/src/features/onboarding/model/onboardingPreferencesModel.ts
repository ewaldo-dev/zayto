import type { LearnerProfile, ScriptSpeakingMode } from "../../../core/db/repositories";
import type { OnboardingMicStatus } from "../components/OnboardingMicStep";

export type OnboardingMicChoice = "undecided" | "granted" | "denied" | "silent";

/**
 * Resolves the effective microphone choice made on onboarding Step 2.
 * Explicit silent opt-out takes precedence over an already-granted OS permission
 * until the learner actively re-enables the microphone on Step 2.
 */
export function resolveOnboardingMicChoice(params: {
  micStatus: OnboardingMicStatus;
  optedSilentOnMicStep: boolean;
}): OnboardingMicChoice {
  if (params.optedSilentOnMicStep) return "silent";
  if (params.micStatus === "granted") return "granted";
  if (params.micStatus === "denied") return "denied";
  return "undecided";
}

/**
 * Resolves the initial canonical ScriptSpeakingMode from platform, Step 2 mic outcome,
 * and Step 3 learner profile.
 * Heritage speakers default to "silent" (they already speak Surayt and can enable speaking
 * anytime in Lesinstellingen).
 */
export function resolveOnboardingSpeakingMode(params: {
  isWeb: boolean;
  micChoice: OnboardingMicChoice;
  profile: LearnerProfile;
}): ScriptSpeakingMode {
  if (params.profile === "heritage") return "silent";
  if (params.isWeb) return "all";
  return params.micChoice === "granted" ? "all" : "silent";
}

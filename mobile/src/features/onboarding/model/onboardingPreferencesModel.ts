import type { ScriptSpeakingMode } from "../../../core/db/repositories";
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
 * Resolves the initial canonical ScriptSpeakingMode from platform and Step 2 mic outcome.
 * The learner profile plays no part: heritage learners often understand Surayt but speak it
 * haltingly, so private speaking practice is on for them too once the microphone is granted.
 */
export function resolveOnboardingSpeakingMode(params: {
  isWeb: boolean;
  micChoice: OnboardingMicChoice;
}): ScriptSpeakingMode {
  if (params.isWeb) return "all";
  return params.micChoice === "granted" ? "all" : "silent";
}

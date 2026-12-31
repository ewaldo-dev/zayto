import { isExamLevel } from "../../../core/config/examLevelOptions";
import type { ScriptSpeakingMode } from "../../../core/db/repositories";
import { isDailyGoal } from "../../../core/preferences/userPreferencesModel";
import type { OnboardingDraft } from "../../../store/useAppStore";
import type { OnboardingMicStatus } from "../components/OnboardingMicStep";

interface OnboardingFlow {
  stepCount: number;
  profileStepIndex: number;
  /** Web has no backup file, so nobody returns there. */
  isWeb: boolean;
}

/**
 * Choices to go on with after the screen was rebuilt. Unknown fields are dropped, a step outside
 * the flow is moved to the nearest one, and anything unreadable falls back to a fresh start.
 * A returning learner never gets past the restore step, which follows the starting point.
 */
export function resolveOnboardingDraft(
  draft: unknown,
  { stepCount, profileStepIndex, isWeb }: OnboardingFlow,
  defaults: Pick<OnboardingDraft, "dailyGoal" | "examLevel">
): OnboardingDraft {
  const raw = (typeof draft === "object" && draft !== null ? draft : {}) as Record<string, unknown>;
  const step = Number.isInteger(raw.stepIndex) ? (raw.stepIndex as number) : 0;
  const wasReturning = typeof raw.isReturning === "boolean" ? raw.isReturning : undefined;
  const lastStep = wasReturning ? profileStepIndex + (isWeb ? 0 : 1) : stepCount - 1;
  return {
    stepIndex: Math.max(0, Math.min(lastStep, step)),
    profile: raw.profile === "heritage" || raw.profile === "reader" ? raw.profile : "beginner",
    isReturning: isWeb ? false : wasReturning,
    dailyGoal: isDailyGoal(raw.dailyGoal) ? raw.dailyGoal : defaults.dailyGoal,
    examLevel: isExamLevel(raw.examLevel) ? raw.examLevel : defaults.examLevel,
    optedSilentOnMicStep: raw.optedSilentOnMicStep === true,
  };
}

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

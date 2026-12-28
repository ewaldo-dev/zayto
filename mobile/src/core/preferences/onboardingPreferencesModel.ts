import { isPlainObject } from "./userPreferencesModel";

export type LearnerProfile = "beginner" | "heritage" | "reader";

export interface OnboardingPreferences {
  completed: boolean;
  learnerProfile: LearnerProfile;
  legalAcceptedAt: string | null;
  legalVersion: string | null;
}

export const DEFAULT_ONBOARDING_PREFERENCES: OnboardingPreferences = {
  completed: false,
  learnerProfile: "beginner",
  legalAcceptedAt: null,
  legalVersion: null,
};

function normalizeLearnerProfile(value: unknown): LearnerProfile {
  return value === "heritage" || value === "reader" ? value : "beginner";
}

function normalizeOptionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function parseRawObject(raw: string | undefined): Record<string, unknown> | null {
  if (raw === undefined) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function coerceOnboardingPreferences(record: Record<string, unknown>): OnboardingPreferences {
  return {
    completed: record.completed === true,
    learnerProfile: normalizeLearnerProfile(record.learnerProfile),
    legalAcceptedAt: normalizeOptionalString(record.legalAcceptedAt),
    legalVersion: normalizeOptionalString(record.legalVersion),
  };
}

export function parseOnboardingPreferences(raw: string | undefined): OnboardingPreferences {
  const record = parseRawObject(raw);
  if (!record) return { ...DEFAULT_ONBOARDING_PREFERENCES };
  return coerceOnboardingPreferences(record);
}

/**
 * Merges known onboarding fields while preserving unknown and legacy keys in the stored JSON.
 */
export function buildMergedOnboardingPreferencesJson(
  raw: string | undefined,
  patch: Partial<OnboardingPreferences>
): { preferences: OnboardingPreferences; valueJson: string } {
  const base = parseRawObject(raw) ?? {};
  const merged: Record<string, unknown> = { ...base };
  if (patch.completed !== undefined) merged.completed = patch.completed === true;
  if (patch.learnerProfile !== undefined) {
    merged.learnerProfile = normalizeLearnerProfile(patch.learnerProfile);
  }
  if (patch.legalAcceptedAt !== undefined) {
    merged.legalAcceptedAt = normalizeOptionalString(patch.legalAcceptedAt);
  }
  if (patch.legalVersion !== undefined) {
    merged.legalVersion = normalizeOptionalString(patch.legalVersion);
  }
  return {
    preferences: coerceOnboardingPreferences(merged),
    valueJson: JSON.stringify(merged),
  };
}

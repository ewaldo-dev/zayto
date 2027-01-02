import type { ExamLevel } from "../config/examLevelOptions";
import { markProgressBackupDirty } from "../backup/progressBackupService";
import { userPreferencesRepository } from "../db/repositories";
import { useAppStore } from "../../store/useAppStore";
import { setHapticsEnabled } from "../utils/hapticsUtils";
import {
  applyUserPreferencesPatch,
  DEFAULT_USER_PREFERENCES,
  DailyGoal,
  ScriptSpeakingMode,
  UserPreferences,
} from "./userPreferencesModel";
import { LearnerProfile } from "./onboardingPreferencesModel";

const PREFERENCE_KEYS: readonly (keyof UserPreferences)[] = [
  "scriptMode",
  "reviewSilentMode",
  "scriptAutoPlayAudio",
  "scriptSpeakingMode",
  "dictionarySortMode",
  "dictionaryFilter",
  "dailyGoal",
  "examLevel",
  "soundEffects",
  "haptics",
  "skippedWordCheck",
  "learningGoal",
];

function readStorePreferences(): UserPreferences {
  const state = useAppStore.getState();
  return {
    scriptMode: state.scriptMode,
    reviewSilentMode: state.reviewSilentMode,
    scriptAutoPlayAudio: state.scriptAutoPlayAudio,
    scriptSpeakingMode: state.scriptSpeakingMode,
    dictionarySortMode: state.dictionarySortMode,
    dictionaryFilter: state.dictionaryFilter,
    dailyGoal: state.dailyGoal,
    examLevel: state.examLevel,
    soundEffects: state.soundEffects,
    haptics: state.haptics,
    skippedWordCheck: state.skippedWordCheck,
    learningGoal: state.learningGoal,
  };
}

function applyToStore(preferences: UserPreferences): void {
  setHapticsEnabled(preferences.haptics);
  useAppStore.getState().applyUserPreferences(preferences);
}

/**
 * Loads persisted learner preferences before the first screen renders.
 * When only legacy onboarding prefs exist, migrates them once eagerly to `user_preferences`.
 */
export function hydrateUserPreferencesFromDb(): void {
  try {
    const resolved = userPreferencesRepository.resolveInitialUserPreferences();
    if (resolved.shouldPersistMigrated) {
      try {
        userPreferencesRepository.saveUserPreferences(resolved.preferences);
      } catch (err) {
        console.warn("Failed to migrate legacy onboarding preferences:", err);
      }
    }
    applyToStore(resolved.preferences);
  } catch (err) {
    console.warn("Failed to hydrate user preferences:", err);
    applyToStore(DEFAULT_USER_PREFERENCES);
  }
}

/**
 * Write-through preference update: synchronous SQLite write first, then one Zustand update.
 * Returns false without touching the store when persistence fails.
 */
export function updateUserPreferences(patch: Partial<UserPreferences>): boolean {
  const current = readStorePreferences();
  const next = applyUserPreferencesPatch(current, patch);
  const changed = PREFERENCE_KEYS.some((key) => next[key] !== current[key]);
  if (!changed) return true;
  try {
    const saved = userPreferencesRepository.saveUserPreferences(next);
    applyToStore(saved);
    markProgressBackupDirty();
    return true;
  } catch (err) {
    console.warn("Failed to persist user preferences:", err);
    return false;
  }
}

export interface CompleteOnboardingPreferencesInput {
  learnerProfile: LearnerProfile;
  scriptSpeakingMode: ScriptSpeakingMode;
  dailyGoal: DailyGoal;
  /** Left out when the learner did not get to choose it. */
  examLevel?: ExamLevel;
}

/**
 * Atomically completes onboarding and saves script preferences in one DB transaction.
 * The store updates only after the transaction commits.
 */
export function completeOnboardingWithPreferences(
  input: CompleteOnboardingPreferencesInput
): boolean {
  try {
    const result = userPreferencesRepository.completeOnboarding(input);
    applyToStore(result.preferences);
    // Enough here: there is no learning progress to copy yet. The flag is only a hint, because
    // not every progress write sets it; each save point still compares the database itself.
    markProgressBackupDirty();
    return true;
  } catch (err) {
    console.warn("Failed to complete onboarding preferences:", err);
    return false;
  }
}

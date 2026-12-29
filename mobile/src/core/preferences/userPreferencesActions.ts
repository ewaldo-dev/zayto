import {
  markBackupNoticeSeenAndDirty,
  markProgressBackupDirty,
  setCloudBackupEnabled,
  syncProgressBackupSnapshot,
} from "../backup/progressBackupService";
import { userPreferencesRepository } from "../db/repositories";
import { useAppStore } from "../../store/useAppStore";
import {
  applyUserPreferencesPatch,
  DEFAULT_USER_PREFERENCES,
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
  };
}

function applyToStore(preferences: UserPreferences): void {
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
  scriptAutoPlayAudio: boolean;
  scriptSpeakingMode: ScriptSpeakingMode;
  cloudBackupEnabled?: boolean;
  markBackupNoticeSeen?: boolean;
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
    try {
      if (input.markBackupNoticeSeen !== false) {
        markBackupNoticeSeenAndDirty();
      }
      const store = useAppStore.getState();
      if (input.cloudBackupEnabled !== undefined) {
        const backupState = setCloudBackupEnabled(input.cloudBackupEnabled);
        store.setCloudBackupEnabled(backupState.enabled);
        store.setCloudBackupLastSyncedAtMs(backupState.lastSyncedAtMs);
      } else {
        const syncedAtMs = syncProgressBackupSnapshot({ checkpointMode: "PASSIVE" });
        if (syncedAtMs !== null) {
          store.setCloudBackupLastSyncedAtMs(syncedAtMs);
        }
      }
    } catch {
      // Never block onboarding completion if snapshot sync fails.
    }
    return true;
  } catch (err) {
    console.warn("Failed to complete onboarding preferences:", err);
    return false;
  }
}

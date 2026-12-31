import { eq } from "drizzle-orm";
import type { ExamLevel } from "../../config/examLevelOptions";
import { appMeta } from "../../../db/schema";
import {
  buildMergedOnboardingPreferencesJson,
  LearnerProfile,
  OnboardingPreferences,
} from "../../preferences/onboardingPreferencesModel";
import {
  applyUserPreferencesPatch,
  coerceUserPreferences,
  DailyGoal,
  ONBOARDING_PREFS_META_KEY,
  resolveInitialUserPreferences,
  ScriptSpeakingMode,
  USER_PREFERENCES_META_KEY,
  UserPreferences,
} from "../../preferences/userPreferencesModel";
import { BaseRepository } from "./BaseRepository";
import { EXAM_LEVEL_OFFER_CLOSED_ROW } from "./ExamLevelOfferRepository";

export interface CompleteOnboardingInput {
  learnerProfile: LearnerProfile;
  scriptSpeakingMode: ScriptSpeakingMode;
  dailyGoal: DailyGoal;
  /** Only when the learner chose it, which also closes the offer after the first lesson. */
  examLevel?: ExamLevel;
}

export interface CompleteOnboardingResult {
  onboarding: OnboardingPreferences;
  preferences: UserPreferences;
}

/**
 * Drizzle ORM repository for persistent learner preferences in `app_meta`.
 * Preferences are stored as one validated JSON row (`user_preferences`); legacy
 * script fields in `user_onboarding_prefs` are migrated once during startup hydration.
 */
export class UserPreferencesRepository extends BaseRepository {
  private readRawMetaValue(key: string): string | undefined {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, key))
      .get();
    return row?.value;
  }

  public resolveInitialUserPreferences(): {
    preferences: UserPreferences;
    shouldPersistMigrated: boolean;
  } {
    const rawNew = this.readRawMetaValue(USER_PREFERENCES_META_KEY);
    const rawLegacy =
      rawNew === undefined ? this.readRawMetaValue(ONBOARDING_PREFS_META_KEY) : undefined;
    return resolveInitialUserPreferences(rawNew, rawLegacy);
  }

  public saveUserPreferences(preferences: UserPreferences): UserPreferences {
    const normalized = coerceUserPreferences(preferences);
    const value = JSON.stringify(normalized);
    this.db
      .insert(appMeta)
      .values({ key: USER_PREFERENCES_META_KEY, value })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value },
      })
      .run();
    return normalized;
  }

  /**
   * Atomically marks onboarding completed and persists the chosen script preferences.
   * Runs strictly synchronously; a failure rolls back every `app_meta` row.
   */
  public completeOnboarding(input: CompleteOnboardingInput): CompleteOnboardingResult {
    return this.db.transaction((tx) => {
      const onboardingRow = tx
        .select({ value: appMeta.value })
        .from(appMeta)
        .where(eq(appMeta.key, ONBOARDING_PREFS_META_KEY))
        .get();
      const userPreferencesRow = tx
        .select({ value: appMeta.value })
        .from(appMeta)
        .where(eq(appMeta.key, USER_PREFERENCES_META_KEY))
        .get();

      const resolved = resolveInitialUserPreferences(
        userPreferencesRow?.value,
        onboardingRow?.value
      );
      const nextPreferences = coerceUserPreferences(
        applyUserPreferencesPatch(resolved.preferences, {
          // New learners start with sound; the default stays off for whoever never chose it.
          scriptAutoPlayAudio: true,
          scriptSpeakingMode: input.scriptSpeakingMode,
          dailyGoal: input.dailyGoal,
          ...(input.examLevel && { examLevel: input.examLevel }),
        })
      );
      const mergedOnboarding = buildMergedOnboardingPreferencesJson(onboardingRow?.value, {
        completed: true,
        learnerProfile: input.learnerProfile,
      });
      const preferencesJson = JSON.stringify(nextPreferences);

      tx.insert(appMeta)
        .values({ key: ONBOARDING_PREFS_META_KEY, value: mergedOnboarding.valueJson })
        .onConflictDoUpdate({
          target: appMeta.key,
          set: { value: mergedOnboarding.valueJson },
        })
        .run();
      tx.insert(appMeta)
        .values({ key: USER_PREFERENCES_META_KEY, value: preferencesJson })
        .onConflictDoUpdate({
          target: appMeta.key,
          set: { value: preferencesJson },
        })
        .run();

      if (input.examLevel) {
        tx.insert(appMeta)
          .values(EXAM_LEVEL_OFFER_CLOSED_ROW)
          .onConflictDoUpdate({
            target: appMeta.key,
            set: { value: EXAM_LEVEL_OFFER_CLOSED_ROW.value },
          })
          .run();
      }

      return {
        onboarding: mergedOnboarding.preferences,
        preferences: nextPreferences,
      };
    });
  }
}

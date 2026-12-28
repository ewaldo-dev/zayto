import {
  applyUserPreferencesPatch,
  coerceUserPreferences,
  DEFAULT_USER_PREFERENCES,
  isPlainObject,
  ONBOARDING_PREFS_META_KEY,
  resolveInitialUserPreferences,
  USER_PREFERENCES_META_KEY,
} from "../../../src/core/preferences/userPreferencesModel";
import type { UserPreferences } from "../../../src/core/preferences/userPreferencesModel";

describe("userPreferencesModel", () => {
  describe("constants and defaults", () => {
    test("exposes expected meta keys", () => {
      expect(USER_PREFERENCES_META_KEY).toBe("user_preferences");
      expect(ONBOARDING_PREFS_META_KEY).toBe("user_onboarding_prefs");
    });

    test("exposes expected default preferences", () => {
      expect(DEFAULT_USER_PREFERENCES).toEqual({
        scriptMode: "dual",
        reviewSilentMode: false,
        scriptAutoPlayAudio: false,
        scriptSpeakingMode: "all",
        dictionarySortMode: "curriculum",
        dictionaryFilter: "all",
      });
    });
  });

  describe("isPlainObject", () => {
    test("returns true only for non-null, non-array objects", () => {
      expect(isPlainObject({})).toBe(true);
      expect(isPlainObject({ scriptMode: "dual" })).toBe(true);
      expect(isPlainObject(null)).toBe(false);
      expect(isPlainObject([])).toBe(false);
      expect(isPlainObject("text")).toBe(false);
      expect(isPlainObject(42)).toBe(false);
      expect(isPlainObject(true)).toBe(false);
      expect(isPlainObject(undefined)).toBe(false);
    });
  });

  describe("coerceUserPreferences", () => {
    test("returns defaults for non-plain-object values", () => {
      for (const value of [undefined, null, "text", 42, true, []]) {
        expect(coerceUserPreferences(value)).toEqual(DEFAULT_USER_PREFERENCES);
      }
    });

    test("keeps all valid fields", () => {
      expect(
        coerceUserPreferences({
          scriptMode: "serto_only",
          reviewSilentMode: true,
          scriptAutoPlayAudio: true,
          scriptSpeakingMode: "focus",
          dictionarySortMode: "az_surayt",
          dictionaryFilter: "learned",
        })
      ).toEqual({
        scriptMode: "serto_only",
        reviewSilentMode: true,
        scriptAutoPlayAudio: true,
        scriptSpeakingMode: "focus",
        dictionarySortMode: "az_surayt",
        dictionaryFilter: "learned",
      });
    });

    test("ignores invalid fields and keeps defaults for them", () => {
      expect(
        coerceUserPreferences({
          scriptMode: "bogus",
          reviewSilentMode: "true",
          scriptAutoPlayAudio: 1,
          scriptSpeakingMode: "loud",
          dictionarySortMode: "random",
          dictionaryFilter: true,
        })
      ).toEqual(DEFAULT_USER_PREFERENCES);
    });

    test("fills missing fields with defaults and keeps a valid subset", () => {
      expect(
        coerceUserPreferences({
          scriptMode: "latin_only",
          dictionaryFilter: "learned",
        })
      ).toEqual({
        ...DEFAULT_USER_PREFERENCES,
        scriptMode: "latin_only",
        dictionaryFilter: "learned",
      });
    });

    test("does not apply cross-field silent mode rules", () => {
      expect(
        coerceUserPreferences({
          reviewSilentMode: true,
          scriptSpeakingMode: "all",
        })
      ).toEqual({
        ...DEFAULT_USER_PREFERENCES,
        reviewSilentMode: true,
        scriptSpeakingMode: "all",
      });
    });
  });

  describe("resolveInitialUserPreferences", () => {
    test("prefers the new row over legacy values", () => {
      const legacy = JSON.stringify({
        scriptAutoPlayAudio: true,
        scriptSpeakingMode: "focus",
      });
      const rawNew = JSON.stringify({
        scriptMode: "serto_only",
        dictionaryFilter: "learned",
      });
      expect(resolveInitialUserPreferences(rawNew, legacy)).toEqual({
        preferences: {
          ...DEFAULT_USER_PREFERENCES,
          scriptMode: "serto_only",
          dictionaryFilter: "learned",
        },
        shouldPersistMigrated: false,
      });
    });

    test("returns defaults for corrupt new row without falling back to legacy", () => {
      const legacy = JSON.stringify({
        scriptAutoPlayAudio: true,
        scriptSpeakingMode: "focus",
      });
      for (const rawNew of ["{not json", "", '[{"scriptMode":"latin_only"}]']) {
        expect(resolveInitialUserPreferences(rawNew, legacy)).toEqual({
          preferences: DEFAULT_USER_PREFERENCES,
          shouldPersistMigrated: false,
        });
      }
    });

    test("returns defaults for array, null, or primitive new rows without legacy fallback", () => {
      const legacy = JSON.stringify({
        scriptAutoPlayAudio: true,
        scriptSpeakingMode: "focus",
      });
      for (const rawNew of ["[]", "null", "42", '"text"', "true"]) {
        expect(resolveInitialUserPreferences(rawNew, legacy)).toEqual({
          preferences: DEFAULT_USER_PREFERENCES,
          shouldPersistMigrated: false,
        });
      }
    });

    test("returns defaults for an empty new object without falling back to legacy", () => {
      const legacy = JSON.stringify({
        scriptAutoPlayAudio: true,
        scriptSpeakingMode: "focus",
      });
      expect(resolveInitialUserPreferences("{}", legacy)).toEqual({
        preferences: DEFAULT_USER_PREFERENCES,
        shouldPersistMigrated: false,
      });
    });

    test("migrates legacy script fields when the new row is missing", () => {
      const legacy = JSON.stringify({
        completed: true,
        learnerProfile: "heritage",
        scriptAutoPlayAudio: true,
        scriptSpeakingMode: "focus",
        scriptSpeakingEnabled: false,
      });
      expect(resolveInitialUserPreferences(undefined, legacy)).toEqual({
        preferences: {
          ...DEFAULT_USER_PREFERENCES,
          scriptAutoPlayAudio: true,
          scriptSpeakingMode: "focus",
        },
        shouldPersistMigrated: true,
      });
    });

    test("migrates when only legacy autoplay is present", () => {
      const legacy = JSON.stringify({ scriptAutoPlayAudio: true });
      expect(resolveInitialUserPreferences(undefined, legacy)).toEqual({
        preferences: {
          ...DEFAULT_USER_PREFERENCES,
          scriptAutoPlayAudio: true,
        },
        shouldPersistMigrated: true,
      });
    });

    test("migrates when only a valid legacy speaking mode is present", () => {
      const legacy = JSON.stringify({ scriptSpeakingMode: "silent" });
      expect(resolveInitialUserPreferences(undefined, legacy)).toEqual({
        preferences: {
          ...DEFAULT_USER_PREFERENCES,
          scriptSpeakingMode: "silent",
        },
        shouldPersistMigrated: true,
      });
    });

    test("does not mark migration without valid legacy script fields", () => {
      const legacyValues = [
        undefined,
        "{broken",
        "[]",
        "null",
        "{}",
        JSON.stringify({
          scriptAutoPlayAudio: "yes",
          scriptSpeakingMode: "loud",
          scriptSpeakingEnabled: 1,
        }),
      ];
      for (const legacy of legacyValues) {
        expect(resolveInitialUserPreferences(undefined, legacy)).toEqual({
          preferences: DEFAULT_USER_PREFERENCES,
          shouldPersistMigrated: false,
        });
      }
    });

    test("migrates heritage learners without speaking fields to silent", () => {
      const result = resolveInitialUserPreferences(
        undefined,
        JSON.stringify({
          completed: true,
          learnerProfile: "heritage",
          scriptAutoPlayAudio: false,
        })
      );
      expect(result).toEqual({
        preferences: {
          ...DEFAULT_USER_PREFERENCES,
          scriptSpeakingMode: "silent",
        },
        shouldPersistMigrated: true,
      });
    });

    test("keeps explicit speaking fields for heritage learners", () => {
      const explicitMode = resolveInitialUserPreferences(
        undefined,
        JSON.stringify({ learnerProfile: "heritage", scriptSpeakingMode: "focus" })
      );
      expect(explicitMode.preferences.scriptSpeakingMode).toBe("focus");

      const explicitEnabled = resolveInitialUserPreferences(
        undefined,
        JSON.stringify({
          learnerProfile: "heritage",
          scriptSpeakingEnabled: true,
        })
      );
      expect(explicitEnabled.preferences.scriptSpeakingMode).toBe("all");
    });

    test("derives speaking mode from legacy scriptSpeakingEnabled boolean", () => {
      const enabled = resolveInitialUserPreferences(
        undefined,
        JSON.stringify({ scriptSpeakingEnabled: true })
      );
      expect(enabled.preferences.scriptSpeakingMode).toBe("all");
      expect(enabled.shouldPersistMigrated).toBe(true);

      const disabled = resolveInitialUserPreferences(
        undefined,
        JSON.stringify({ scriptSpeakingEnabled: false })
      );
      expect(disabled.preferences.scriptSpeakingMode).toBe("silent");
      expect(disabled.shouldPersistMigrated).toBe(true);
    });

    test("prefers a valid legacy scriptSpeakingMode over scriptSpeakingEnabled", () => {
      const legacy = JSON.stringify({
        scriptSpeakingMode: "focus",
        scriptSpeakingEnabled: false,
      });
      const result = resolveInitialUserPreferences(undefined, legacy);
      expect(result.preferences.scriptSpeakingMode).toBe("focus");
      expect(result.shouldPersistMigrated).toBe(true);
    });

    test("ignores an invalid legacy scriptSpeakingMode and uses enabled boolean", () => {
      const legacy = JSON.stringify({
        scriptSpeakingMode: "loud",
        scriptSpeakingEnabled: false,
      });
      const result = resolveInitialUserPreferences(undefined, legacy);
      expect(result.preferences.scriptSpeakingMode).toBe("silent");
      expect(result.shouldPersistMigrated).toBe(true);
    });
  });

  describe("applyUserPreferencesPatch", () => {
    const silentCurrent: UserPreferences = {
      ...DEFAULT_USER_PREFERENCES,
      reviewSilentMode: true,
      scriptSpeakingMode: "silent",
      dictionarySortMode: "az_nl",
    };

    test("applies valid defined fields and returns a new object", () => {
      const next = applyUserPreferencesPatch(silentCurrent, {
        scriptMode: "latin_only",
        dictionarySortMode: "az_surayt",
        dictionaryFilter: "learned",
        scriptAutoPlayAudio: true,
      });
      expect(next).not.toBe(silentCurrent);
      expect(next).toEqual({
        ...silentCurrent,
        scriptMode: "latin_only",
        dictionarySortMode: "az_surayt",
        dictionaryFilter: "learned",
        scriptAutoPlayAudio: true,
      });
    });

    test("clears reviewSilentMode when speaking mode becomes non-silent", () => {
      for (const mode of ["all", "focus"] as const) {
        const next = applyUserPreferencesPatch(silentCurrent, {
          scriptSpeakingMode: mode,
        });
        expect(next.scriptSpeakingMode).toBe(mode);
        expect(next.reviewSilentMode).toBe(false);
      }
    });

    test("does not clear reviewSilentMode when speaking mode stays silent", () => {
      const next = applyUserPreferencesPatch(silentCurrent, {
        scriptSpeakingMode: "silent",
      });
      expect(next.scriptSpeakingMode).toBe("silent");
      expect(next.reviewSilentMode).toBe(true);
    });

    test("respects an explicit reviewSilentMode in the same patch", () => {
      const next = applyUserPreferencesPatch(silentCurrent, {
        scriptSpeakingMode: "all",
        reviewSilentMode: true,
      });
      expect(next.scriptSpeakingMode).toBe("all");
      expect(next.reviewSilentMode).toBe(true);
    });

    test("does not clear reviewSilentMode when enabling autoplay", () => {
      const next = applyUserPreferencesPatch(silentCurrent, {
        scriptAutoPlayAudio: true,
      });
      expect(next.scriptAutoPlayAudio).toBe(true);
      expect(next.reviewSilentMode).toBe(true);
    });

    test("ignores invalid patch fields", () => {
      const invalidPatch = {
        scriptMode: "bogus",
        reviewSilentMode: "yes",
        scriptAutoPlayAudio: 1,
        scriptSpeakingMode: "loud",
        dictionarySortMode: "random",
        dictionaryFilter: "unknown",
      } as unknown as Partial<UserPreferences>;
      expect(applyUserPreferencesPatch(silentCurrent, invalidPatch)).toEqual(silentCurrent);
    });

    test("returns a new object for an empty patch without mutating current", () => {
      const next = applyUserPreferencesPatch(silentCurrent, {});
      expect(next).toEqual(silentCurrent);
      expect(next).not.toBe(silentCurrent);
    });
  });
});

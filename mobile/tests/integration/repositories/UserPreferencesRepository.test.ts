import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import {
  EXAM_LEVEL_OFFER_META_KEY,
  UserPreferencesRepository,
} from "../../../src/core/db/repositories";
import {
  DEFAULT_USER_PREFERENCES,
  ONBOARDING_PREFS_META_KEY,
  USER_PREFERENCES_META_KEY,
  UserPreferences,
} from "../../../src/core/preferences/userPreferencesModel";
import { appMeta } from "../../../src/db/schema";

type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];
type TestSqlDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["sqlDb"];

function readMetaMap(db: TestDb): Record<string, string> {
  const rows = db.select().from(appMeta).all();
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

function seedMeta(db: TestDb, key: string, value: string): void {
  db.insert(appMeta)
    .values({ key, value })
    .onConflictDoUpdate({ target: appMeta.key, set: { value } })
    .run();
}

function installAbortOnUserPreferencesInsert(sqlDb: TestSqlDb): void {
  sqlDb.run(`
    CREATE TRIGGER abort_user_preferences_insert
    BEFORE INSERT ON app_meta
    WHEN NEW.key = '${USER_PREFERENCES_META_KEY}'
    BEGIN
      SELECT RAISE(ABORT, 'blocked user_preferences write');
    END;
  `);
}

describe("UserPreferencesRepository", () => {
  test("returns defaults on a fresh database", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new UserPreferencesRepository(db as any);

    expect(repo.resolveInitialUserPreferences()).toEqual({
      preferences: DEFAULT_USER_PREFERENCES,
      shouldPersistMigrated: false,
    });
  });

  test("migrates legacy onboarding script fields when the user_preferences row is missing", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new UserPreferencesRepository(db as any);
    const legacy = {
      completed: true,
      learnerProfile: "heritage",
      legalAcceptedAt: "2026-12-01T10:00:00.000Z",
      legalVersion: "1.0",
      scriptAutoPlayAudio: true,
      scriptSpeakingMode: "focus",
    };
    seedMeta(db, ONBOARDING_PREFS_META_KEY, JSON.stringify(legacy));

    const resolved = repo.resolveInitialUserPreferences();
    expect(resolved).toEqual({
      preferences: {
        ...DEFAULT_USER_PREFERENCES,
        scriptAutoPlayAudio: true,
        scriptSpeakingMode: "focus",
      },
      shouldPersistMigrated: true,
    });
    expect(readMetaMap(db)[USER_PREFERENCES_META_KEY]).toBeUndefined();

    const saved = repo.saveUserPreferences(resolved.preferences);
    expect(saved).toEqual(resolved.preferences);
    expect(JSON.parse(readMetaMap(db)[USER_PREFERENCES_META_KEY]!)).toEqual(resolved.preferences);
    expect(repo.resolveInitialUserPreferences()).toEqual({
      preferences: resolved.preferences,
      shouldPersistMigrated: false,
    });
  });

  test("derives legacy speaking mode from scriptSpeakingEnabled when no valid mode exists", async () => {
    for (const [enabled, expectedMode] of [
      [false, "silent"],
      [true, "all"],
    ] as const) {
      const { db } = await createTestDrizzleDb();
      const repo = new UserPreferencesRepository(db as any);
      seedMeta(db, ONBOARDING_PREFS_META_KEY, JSON.stringify({ scriptSpeakingEnabled: enabled }));

      const resolved = repo.resolveInitialUserPreferences();
      expect(resolved.shouldPersistMigrated).toBe(true);
      expect(resolved.preferences.scriptSpeakingMode).toBe(expectedMode);

      repo.saveUserPreferences(resolved.preferences);
      expect(readMetaMap(db)[USER_PREFERENCES_META_KEY]).toBeDefined();
      expect(repo.resolveInitialUserPreferences().preferences).toEqual(resolved.preferences);
    }
  });

  test("migrates a heritage legacy row without speaking fields to silent", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new UserPreferencesRepository(db as any);
    seedMeta(
      db,
      ONBOARDING_PREFS_META_KEY,
      JSON.stringify({
        completed: true,
        learnerProfile: "heritage",
        legalAcceptedAt: "2026-12-01T10:00:00.000Z",
        legalVersion: "1.0",
        scriptAutoPlayAudio: false,
      })
    );

    const resolved = repo.resolveInitialUserPreferences();
    expect(resolved).toEqual({
      preferences: {
        ...DEFAULT_USER_PREFERENCES,
        scriptSpeakingMode: "silent",
      },
      shouldPersistMigrated: true,
    });

    repo.saveUserPreferences(resolved.preferences);
    expect(JSON.parse(readMetaMap(db)[USER_PREFERENCES_META_KEY]!)).toEqual(resolved.preferences);
    expect(repo.resolveInitialUserPreferences().shouldPersistMigrated).toBe(false);
  });

  test("returns defaults without migration for a beginner without speaking fields", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new UserPreferencesRepository(db as any);
    seedMeta(
      db,
      ONBOARDING_PREFS_META_KEY,
      JSON.stringify({
        completed: true,
        learnerProfile: "beginner",
        legalAcceptedAt: "2026-12-01T10:00:00.000Z",
        legalVersion: "1.0",
      })
    );

    expect(repo.resolveInitialUserPreferences()).toEqual({
      preferences: DEFAULT_USER_PREFERENCES,
      shouldPersistMigrated: false,
    });
  });

  test("does not fall back to legacy fields when the new row is corrupt or not an object", async () => {
    const legacy = JSON.stringify({
      completed: true,
      scriptAutoPlayAudio: true,
      scriptSpeakingMode: "focus",
    });
    const corruptNewRows = [
      "{not valid json",
      "",
      "[]",
      JSON.stringify([{ scriptAutoPlayAudio: true }]),
      "null",
      '"text"',
      "42",
      "true",
      JSON.stringify({ scriptMode: "bogus" }),
    ];

    for (const rawNew of corruptNewRows) {
      const { db } = await createTestDrizzleDb();
      const repo = new UserPreferencesRepository(db as any);
      seedMeta(db, ONBOARDING_PREFS_META_KEY, legacy);
      seedMeta(db, USER_PREFERENCES_META_KEY, rawNew);

      expect(repo.resolveInitialUserPreferences()).toEqual({
        preferences: DEFAULT_USER_PREFERENCES,
        shouldPersistMigrated: false,
      });
    }
  });

  test("round-trips preferences, overwrites saves, and preserves unrelated app_meta keys", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new UserPreferencesRepository(db as any);
    seedMeta(db, "content_version", "30");
    seedMeta(db, "unrelated_key", "keep-me");

    const first: UserPreferences = {
      scriptMode: "latin_only",
      reviewSilentMode: true,
      scriptAutoPlayAudio: true,
      scriptSpeakingMode: "focus",
      dictionarySortMode: "az_surayt",
      dictionaryFilter: "learned",
      dailyGoal: "intensive",
      examLevel: "strict",
      soundEffects: true,
      haptics: false,
    };
    expect(repo.saveUserPreferences(first)).toEqual(first);
    expect(repo.resolveInitialUserPreferences()).toEqual({
      preferences: first,
      shouldPersistMigrated: false,
    });

    const overwritten: UserPreferences = {
      ...DEFAULT_USER_PREFERENCES,
      scriptMode: "serto_only",
      scriptSpeakingMode: "silent",
      dictionarySortMode: "az_nl",
    };
    expect(repo.saveUserPreferences(overwritten)).toEqual(overwritten);
    expect(repo.resolveInitialUserPreferences().preferences).toEqual(overwritten);

    const meta = readMetaMap(db);
    expect(meta.content_version).toBe("30");
    expect(meta.unrelated_key).toBe("keep-me");
    expect(JSON.parse(meta[USER_PREFERENCES_META_KEY]!)).toEqual(overwritten);
  });

  test("normalizes invalid preference fields before persisting", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new UserPreferencesRepository(db as any);

    const normalized = repo.saveUserPreferences({
      scriptMode: "bogus",
      reviewSilentMode: "yes",
      scriptAutoPlayAudio: true,
      scriptSpeakingMode: "loud",
      dictionarySortMode: "random",
      dictionaryFilter: "unknown",
    } as unknown as UserPreferences);

    expect(normalized).toEqual({
      ...DEFAULT_USER_PREFERENCES,
      scriptAutoPlayAudio: true,
    });
    expect(JSON.parse(readMetaMap(db)[USER_PREFERENCES_META_KEY]!)).toEqual(normalized);
  });

  test("completeOnboarding writes both rows on a fresh database", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new UserPreferencesRepository(db as any);

    const result = repo.completeOnboarding({
      learnerProfile: "reader",
      scriptAutoPlayAudio: true,
      scriptSpeakingMode: "focus",
      dailyGoal: "regular",
      examLevel: "strict",
    });

    expect(result.onboarding).toEqual({
      completed: true,
      learnerProfile: "reader",
      legalAcceptedAt: null,
      legalVersion: null,
    });
    expect(result.preferences).toEqual({
      ...DEFAULT_USER_PREFERENCES,
      scriptAutoPlayAudio: true,
      scriptSpeakingMode: "focus",
      dailyGoal: "regular",
      examLevel: "strict",
    });

    const meta = readMetaMap(db);
    expect(JSON.parse(meta[ONBOARDING_PREFS_META_KEY]!)).toEqual({
      completed: true,
      learnerProfile: "reader",
    });
    expect(JSON.parse(meta[USER_PREFERENCES_META_KEY]!)).toEqual(result.preferences);
  });

  test("completeOnboarding preserves legal and unknown keys, applies script prefs, and clears reviewSilentMode for non-silent modes", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new UserPreferencesRepository(db as any);

    const existingOnboarding = {
      completed: false,
      learnerProfile: "beginner",
      legalAcceptedAt: "2026-12-01T10:00:00.000Z",
      legalVersion: "1.0",
      scriptAutoPlayAudio: true,
      scriptSpeakingMode: "all",
      scriptSpeakingEnabled: true,
      legacyUnknown: "keep-me",
      nested: { keeps: true },
    };
    seedMeta(db, ONBOARDING_PREFS_META_KEY, JSON.stringify(existingOnboarding));
    const existingPreferences: UserPreferences = {
      ...DEFAULT_USER_PREFERENCES,
      scriptMode: "serto_only",
      reviewSilentMode: true,
      scriptAutoPlayAudio: true,
      scriptSpeakingMode: "all",
      dictionarySortMode: "az_nl",
      dictionaryFilter: "learned",
    };
    repo.saveUserPreferences(existingPreferences);

    const result = repo.completeOnboarding({
      learnerProfile: "heritage",
      scriptAutoPlayAudio: false,
      scriptSpeakingMode: "all",
      dailyGoal: "regular",
      examLevel: "strict",
    });

    expect(result.onboarding).toEqual({
      completed: true,
      learnerProfile: "heritage",
      legalAcceptedAt: "2026-12-01T10:00:00.000Z",
      legalVersion: "1.0",
    });
    expect(result.preferences).toEqual({
      ...existingPreferences,
      reviewSilentMode: false,
      scriptAutoPlayAudio: false,
      scriptSpeakingMode: "all",
      dailyGoal: "regular",
      examLevel: "strict",
    });

    const meta = readMetaMap(db);
    expect(JSON.parse(meta[ONBOARDING_PREFS_META_KEY]!)).toEqual({
      ...existingOnboarding,
      completed: true,
      learnerProfile: "heritage",
    });
    expect(JSON.parse(meta[USER_PREFERENCES_META_KEY]!)).toEqual(result.preferences);
  });

  test("completeOnboarding keeps reviewSilentMode when selecting silent speaking mode", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new UserPreferencesRepository(db as any);
    repo.saveUserPreferences({
      ...DEFAULT_USER_PREFERENCES,
      reviewSilentMode: true,
      scriptSpeakingMode: "all",
    });

    const result = repo.completeOnboarding({
      learnerProfile: "beginner",
      scriptAutoPlayAudio: false,
      scriptSpeakingMode: "silent",
      dailyGoal: "regular",
      examLevel: "strict",
    });

    expect(result.preferences.reviewSilentMode).toBe(true);
    expect(result.preferences.scriptSpeakingMode).toBe("silent");
  });

  test.each([
    ["normal", "normal", "1"],
    ["strict", "strict", "1"],
    [undefined, "normal", undefined],
  ] as const)("chosen level %s stores %s and closes the offer: %s", async (chosen, level, key) => {
    const { db } = await createTestDrizzleDb();
    const result = new UserPreferencesRepository(db as any).completeOnboarding({
      learnerProfile: "reader",
      scriptAutoPlayAudio: true,
      scriptSpeakingMode: "all",
      dailyGoal: "calm",
      examLevel: chosen,
    });
    expect(result.preferences.examLevel).toBe(level);
    expect(readMetaMap(db)[EXAM_LEVEL_OFFER_META_KEY]).toBe(key);
  });

  test("a failed key rolls back the level and the onboarding", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    sqlDb.run(`CREATE TRIGGER abort_offer BEFORE INSERT ON app_meta
      WHEN NEW.key = '${EXAM_LEVEL_OFFER_META_KEY}' BEGIN SELECT RAISE(ABORT, 'blocked'); END;`);
    expect(() =>
      new UserPreferencesRepository(db as any).completeOnboarding({
        learnerProfile: "reader",
        scriptAutoPlayAudio: true,
        scriptSpeakingMode: "all",
        dailyGoal: "calm",
        examLevel: "strict",
      })
    ).toThrow();
    const meta = readMetaMap(db);
    expect(meta[USER_PREFERENCES_META_KEY]).toBeUndefined();
    expect(meta[ONBOARDING_PREFS_META_KEY]).toBeUndefined();
  });

  test("completeOnboarding rolls back the onboarding row when user_preferences upsert fails on sql.js", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    const repo = new UserPreferencesRepository(db as any);
    const originalOnboarding = JSON.stringify({
      completed: false,
      learnerProfile: "beginner",
      legalAcceptedAt: "2026-12-01T10:00:00.000Z",
      legalVersion: "1.0",
      scriptAutoPlayAudio: true,
      scriptSpeakingMode: "focus",
      legacyUnknown: "keep-me",
    });
    seedMeta(db, ONBOARDING_PREFS_META_KEY, originalOnboarding);
    installAbortOnUserPreferencesInsert(sqlDb);

    expect(() =>
      repo.completeOnboarding({
        learnerProfile: "heritage",
        scriptAutoPlayAudio: false,
        scriptSpeakingMode: "all",
        dailyGoal: "regular",
        examLevel: "strict",
      })
    ).toThrow();

    const meta = readMetaMap(db);
    expect(meta[ONBOARDING_PREFS_META_KEY]).toBe(originalOnboarding);
    expect(meta[USER_PREFERENCES_META_KEY]).toBeUndefined();
  });

  test("completeOnboarding rolls back both rows when user_preferences upsert fails and no rows existed", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    const repo = new UserPreferencesRepository(db as any);
    installAbortOnUserPreferencesInsert(sqlDb);

    expect(() =>
      repo.completeOnboarding({
        learnerProfile: "beginner",
        scriptAutoPlayAudio: false,
        scriptSpeakingMode: "silent",
        dailyGoal: "regular",
        examLevel: "strict",
      })
    ).toThrow();

    const meta = readMetaMap(db);
    expect(meta[ONBOARDING_PREFS_META_KEY]).toBeUndefined();
    expect(meta[USER_PREFERENCES_META_KEY]).toBeUndefined();
  });
});

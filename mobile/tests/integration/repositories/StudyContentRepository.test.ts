import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { StudyContentRepository } from "../../../src/core/db/repositories";
import { ONBOARDING_PREFS_META_KEY } from "../../../src/core/preferences/userPreferencesModel";
import { appMeta, grammarSections } from "../../../src/db/schema";

describe("StudyContentRepository (Surcofo, bookmarks, preferences, exercise progress)", () => {
  test("getSurcofoSections sorts 4.x sections numerically and getGrammarSectionById resolves by id", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new StudyContentRepository(db as any);

    db.insert(grammarSections)
      .values([
        {
          id: "surcofo_10",
          lessonId: null,
          sourceSection: "4.10",
          orderIndex: 10,
          titleNl: "Tijden",
          titleSuraytLat: "",
          titleSuraytSerto: "",
          summaryNl: "",
          blocksJson: "{}",
        },
        {
          id: "surcofo_2",
          lessonId: null,
          sourceSection: "4.2",
          orderIndex: 2,
          titleNl: "Voornaamwoorden",
          titleSuraytLat: "",
          titleSuraytSerto: "",
          summaryNl: "",
          blocksJson: "{}",
        },
        {
          id: "lesson_gram",
          lessonId: null,
          sourceSection: "1.3",
          orderIndex: 1,
          titleNl: "Les 1",
          titleSuraytLat: "",
          titleSuraytSerto: "",
          summaryNl: "",
          blocksJson: "{}",
        },
      ])
      .run();

    const surcofo = repo.getSurcofoSections();
    expect(surcofo.map((s) => s.sourceSection)).toEqual(["4.2", "4.10"]);
    expect(repo.getGrammarSectionById("surcofo_2")?.titleNl).toBe("Voornaamwoorden");
    expect(repo.getGrammarSectionById("missing")).toBeNull();
  });

  test("reading bookmarks persist, clamp negatives, and list via getAllReadingBookmarks", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new StudyContentRepository(db as any);

    expect(repo.getReadingBookmark("read_01")).toBe(0);
    repo.setReadingBookmark("read_01", 4);
    repo.setReadingBookmark("read_02", -3);

    expect(repo.getReadingBookmark("read_01")).toBe(4);
    expect(repo.getReadingBookmark("read_02")).toBe(0);
    expect(repo.getAllReadingBookmarks()).toEqual({ read_01: 4, read_02: 0 });
  });

  test("reading preferences return defaults, merge partial updates, and recover from invalid JSON", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new StudyContentRepository(db as any);

    expect(repo.getReadingPreferences()).toEqual({
      scriptMode: "both",
      viewMode: "paged",
      playbackRate: 1.0,
    });

    const updated = repo.setReadingPreferences({ scriptMode: "serto", playbackRate: 0.75 });
    expect(updated).toEqual({
      scriptMode: "serto",
      viewMode: "paged",
      playbackRate: 0.75,
    });
    expect(repo.getReadingPreferences()).toEqual(updated);

    db.insert(appMeta)
      .values({ key: "reading_preferences", value: "{bad" })
      .onConflictDoUpdate({ target: appMeta.key, set: { value: "{bad" } })
      .run();

    expect(repo.getReadingPreferences()).toEqual({
      scriptMode: "both",
      viewMode: "paged",
      playbackRate: 1.0,
    });
  });

  test("exercise progress persists understood/practice statuses and clears on null", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new StudyContentRepository(db as any);

    expect(repo.getExerciseProgress("read_01")).toEqual({});

    repo.setExerciseQuestionStatus("read_01", "ex_1_0", "practice");
    repo.setExerciseQuestionStatus("read_01", "ex_1_1", "understood");
    expect(repo.getExerciseProgress("read_01")).toEqual({
      ex_1_0: "practice",
      ex_1_1: "understood",
    });

    const afterClear = repo.setExerciseQuestionStatus("read_01", "ex_1_0", null);
    expect(afterClear).toEqual({ ex_1_1: "understood" });
    expect(repo.getExerciseProgress("read_01")).toEqual({ ex_1_1: "understood" });
  });

  test("onboarding preferences default safely and persist partial updates without script fields", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new StudyContentRepository(db as any);

    expect(repo.getOnboardingPreferences()).toEqual({
      completed: false,
      learnerProfile: "beginner",
      legalAcceptedAt: null,
      legalVersion: null,
    });

    const acceptedAt = "2026-12-17T10:30:00.000Z";
    const legalSaved = repo.saveOnboardingPreferences({
      legalAcceptedAt: acceptedAt,
      legalVersion: "1.0",
    });
    expect(legalSaved).toEqual({
      completed: false,
      learnerProfile: "beginner",
      legalAcceptedAt: acceptedAt,
      legalVersion: "1.0",
    });
    expect(legalSaved.legalAcceptedAt).toBe(acceptedAt);
    expect(legalSaved.legalVersion).toBe("1.0");

    const saved = repo.saveOnboardingPreferences({
      completed: true,
      learnerProfile: "heritage",
    });
    expect(saved).toEqual({
      completed: true,
      learnerProfile: "heritage",
      legalAcceptedAt: acceptedAt,
      legalVersion: "1.0",
    });
    expect(repo.getOnboardingPreferences()).toEqual(saved);
  });

  test("saveOnboardingPreferences preserves raw legacy script and unknown keys in stored JSON", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new StudyContentRepository(db as any);
    const rawStored = {
      completed: true,
      learnerProfile: "heritage",
      legalAcceptedAt: "2026-12-17T10:30:00.000Z",
      legalVersion: "1.0",
      scriptAutoPlayAudio: true,
      scriptSpeakingMode: "focus",
      scriptSpeakingEnabled: false,
      legacyExtra: "keep-me",
    };
    db.insert(appMeta)
      .values({
        key: ONBOARDING_PREFS_META_KEY,
        value: JSON.stringify(rawStored),
      })
      .run();

    const updated = repo.saveOnboardingPreferences({
      legalAcceptedAt: "2026-12-18T08:00:00.000Z",
    });
    expect(updated).toEqual({
      completed: true,
      learnerProfile: "heritage",
      legalAcceptedAt: "2026-12-18T08:00:00.000Z",
      legalVersion: "1.0",
    });

    const row = db
      .select()
      .from(appMeta)
      .all()
      .find((entry) => entry.key === ONBOARDING_PREFS_META_KEY);
    expect(JSON.parse(row!.value)).toEqual({
      ...rawStored,
      legalAcceptedAt: "2026-12-18T08:00:00.000Z",
    });
  });
});

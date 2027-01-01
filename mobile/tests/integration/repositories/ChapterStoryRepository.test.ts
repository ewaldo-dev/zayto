import fs from "fs";
import path from "path";
import initSqlJs from "sql.js";
import { drizzle } from "drizzle-orm/sql-js";
import { eq } from "drizzle-orm";
import * as schema from "../../../src/db/schema";
import { ensureSrsSchema } from "../../../src/db/srsSchemaBootstrap";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";
import { ChapterStoryRepository } from "../../../src/core/db/repositories/ChapterStoryRepository";
import { getChapterStories } from "../../../src/features/chapter-story/model/chapterStoryModel";

const CHAPTER_STORIES = getChapterStories();

const BUNDLED_DB_PATH = path.resolve(__dirname, "../../../assets/database/surayt.db");

async function openInMemoryCopyOfBundledDb() {
  const SQL = await initSqlJs({
    locateFile: (file: string) => require.resolve(`sql.js/dist/${file}`),
  });
  const fileBuffer = fs.readFileSync(BUNDLED_DB_PATH);
  const sqlDb = new SQL.Database(fileBuffer);
  ensureSrsSchema(createRawSqliteAdapter(sqlDb));
  for (const ddl of [
    `CREATE TABLE IF NOT EXISTS study_milestones (
      key TEXT PRIMARY KEY NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      best_score INTEGER,
      completed_at INTEGER NOT NULL
    );`,
    "ALTER TABLE srs_cards ADD COLUMN meaning_qualified INTEGER NOT NULL DEFAULT 0;",
    "ALTER TABLE sentences ADD COLUMN source_order INTEGER NOT NULL DEFAULT 0;",
  ]) {
    try {
      sqlDb.run(ddl);
    } catch {
      // Column already exists
    }
  }
  const db = drizzle(sqlDb, { schema });
  return { db, sqlDb };
}

describe("ChapterStoryRepository against bundled surayt.db", () => {
  it("loads all 12 stories in strict source_order with complete audio, Serto, NL, and word glosses", async () => {
    const { db, sqlDb } = await openInMemoryCopyOfBundledDb();
    try {
      const repo = new ChapterStoryRepository(db);

      for (const story of CHAPTER_STORIES) {
        const anchorLesson = db
          .select({ id: schema.lessons.id })
          .from(schema.lessons)
          .where(eq(schema.lessons.id, story.afterLessonId))
          .get();
        expect(anchorLesson?.id).toBe(story.afterLessonId);

        const rows = repo.getStorySentencesBySection(story.sourceSection);
        expect(rows.length).toBeGreaterThanOrEqual(15);

        let prevOrder = 0;
        for (const row of rows) {
          expect(row.sourceOrder).toBeGreaterThan(prevOrder);
          prevOrder = row.sourceOrder;
          expect(row.audioUrl?.trim().length).toBeGreaterThan(0);
          expect(row.suraytSerto.trim().length).toBeGreaterThan(0);
          expect(row.suraytLat.trim().length).toBeGreaterThan(0);
          expect(row.translationNl.trim().length).toBeGreaterThan(0);
        }

        const lookup = repo.getStoryWordLookup(
          rows.map((r) => r.id),
          story.familyLessonPrefix
        );
        const linkedCount = Object.values(lookup).reduce(
          (sum, entries) => sum + entries.filter((e) => e.primaryGloss !== null).length,
          0
        );
        expect(linkedCount).toBeGreaterThan(20);
        const glosses = Object.values(lookup)
          .flat()
          .map((entry) => entry.primaryGloss);
        expect(glosses.some((gloss) => Boolean(gloss?.audioAltUrl))).toBe(true);
      }
    } finally {
      sqlDb.close();
    }
  });

  it("excludes priority_tier=3 words from getKnownWordIds and awards +25 XP atomically once", async () => {
    const { db, sqlDb } = await openInMemoryCopyOfBundledDb();
    try {
      const repo = new ChapterStoryRepository(db);
      const tier3Word = db
        .select({ id: schema.words.id })
        .from(schema.words)
        .where(eq(schema.words.priorityTier, 3))
        .limit(1)
        .get();
      const tier1Word = db
        .select({ id: schema.words.id })
        .from(schema.words)
        .where(eq(schema.words.priorityTier, 1))
        .limit(1)
        .get();

      expect(tier3Word).toBeDefined();
      expect(tier1Word).toBeDefined();

      const now = Date.now();
      for (const wordId of [tier3Word!.id, tier1Word!.id]) {
        db.insert(schema.srsCards)
          .values({
            itemId: wordId,
            itemType: "word",
            status: "review",
            repetitions: 3,
            meaningQualified: 1,
            nextReviewAt: now + 86400_000,
          })
          .onConflictDoUpdate({
            target: schema.srsCards.itemId,
            set: { status: "review", repetitions: 3, meaningQualified: 1 },
          })
          .run();
      }

      const knownIds = repo.getKnownWordIds();
      expect(knownIds.has(tier1Word!.id)).toBe(true);
      expect(knownIds.has(tier3Word!.id)).toBe(false);

      // First completion on a brand-new date creates daily_activity and awards +25 XP
      const testDate = "2099-01-15";
      const first = repo.recordStoryCompletionWithXp("story_06_bayto", 50, 25, testDate);
      expect(first).toEqual({ isFirstCompletion: true, bestScore: 50, awardedXp: 25 });

      // Second (or double-tapped) completion awards 0 XP and updates bestScore monotonically
      const second = repo.recordStoryCompletionWithXp("story_06_bayto", 100, 25, testDate);
      expect(second).toEqual({ isFirstCompletion: false, bestScore: 100, awardedXp: 0 });

      const third = repo.recordStoryCompletionWithXp("story_06_bayto", 50, 25, testDate);
      expect(third).toEqual({ isFirstCompletion: false, bestScore: 100, awardedXp: 0 });

      const activityRow = db
        .select()
        .from(schema.dailyActivity)
        .where(eq(schema.dailyActivity.dateIso, testDate))
        .get();
      expect(activityRow).toMatchObject({ xpEarned: 25, lessonsCompleted: 3 });

      // Reading it again on another day makes that day active too
      repo.recordStoryCompletionWithXp("story_06_bayto", 100, 25, "2099-01-16");
      const nextDay = db
        .select()
        .from(schema.dailyActivity)
        .where(eq(schema.dailyActivity.dateIso, "2099-01-16"))
        .get();
      expect(nextDay).toMatchObject({ xpEarned: 0, lessonsCompleted: 1, studySeconds: 60 });

      const completed = repo.getCompletedStories();
      expect(completed.story_06_bayto?.bestScore).toBe(100);
    } finally {
      sqlDb.close();
    }
  });

  it("awards first-completion XP when upgrading an in_progress milestone and rejects empty storyId", async () => {
    const { db, sqlDb } = await openInMemoryCopyOfBundledDb();
    try {
      const repo = new ChapterStoryRepository(db);
      expect(() => repo.recordStoryCompletionWithXp("   ", 100)).toThrow(
        "storyId must be a non-empty string."
      );

      db.insert(schema.studyMilestones)
        .values({
          key: "chapter_story:story_03_slomo",
          status: "in_progress",
          bestScore: 20,
          completedAt: 1_700_000_000_000,
        })
        .run();

      const testDate = "2099-01-16";
      const result = repo.recordStoryCompletionWithXp("story_03_slomo", 80, 25, testDate);
      expect(result).toEqual({ isFirstCompletion: true, bestScore: 80, awardedXp: 25 });

      const activityRow = db
        .select()
        .from(schema.dailyActivity)
        .where(eq(schema.dailyActivity.dateIso, testDate))
        .get();
      expect(activityRow?.xpEarned).toBe(25);
    } finally {
      sqlDb.close();
    }
  });
});

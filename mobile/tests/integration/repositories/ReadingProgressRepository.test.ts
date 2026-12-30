import { eq } from "drizzle-orm";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import {
  inspectProgressBackup,
  serializeProgressBackup,
} from "../../../src/core/backup/progressBackupModel";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import { ReadingProgressRepository } from "../../../src/core/db/repositories/ReadingProgressRepository";
import { ReminderRepository } from "../../../src/core/db/repositories/ReminderRepository";
import { StudyContentRepository } from "../../../src/core/db/repositories/StudyContentRepository";
import { TrackerRepository } from "../../../src/core/db/repositories/TrackerRepository";
import { appMeta, dailyActivity, studyMilestones } from "../../../src/db/schema";

const STORY = "read_3_1";
const KEY = `reading_${STORY}`;
const DAY_1 = new Date(2026, 9, 3, 12);
const DAY_2 = new Date(2026, 9, 4, 12);

async function setup() {
  const { db, sqlDb } = await createTestDrizzleDb();
  const repo = new ReadingProgressRepository(db as any);
  return {
    db,
    sqlDb,
    repo,
    backup: new ProgressBackupRepository(db as any),
    readMilestone: () =>
      db.select().from(studyMilestones).where(eq(studyMilestones.key, KEY)).get(),
    readDays: () => db.select().from(dailyActivity).all(),
    insertOldCompletion: () =>
      db
        .insert(studyMilestones)
        .values({ key: KEY, status: "completed", bestScore: 100, completedAt: 1_700_000_000_000 })
        .run(),
  };
}

describe("ReadingProgressRepository", () => {
  test("the first completion books 25 XP and makes the day active", async () => {
    const { db, repo, readMilestone } = await setup();

    expect(repo.setReadingCompleted(STORY, true, DAY_1)).toBe(25);

    expect(repo.getCompletedReadingIds()).toEqual(new Set([STORY]));
    expect(readMilestone()).toEqual({
      key: KEY,
      status: "completed",
      bestScore: 100,
      completedAt: DAY_1.getTime(),
    });
    expect(new TrackerRepository(db as any).getStatsSnapshot("2026-10-03")).toMatchObject({
      totalXp: 25,
      todayXp: 25,
      currentStreak: 1,
      practicedToday: true,
    });
  });

  test.each([
    [new Date(2026, 9, 3, 0, 1), "2026-10-03"],
    [new Date(2026, 9, 3, 23, 59), "2026-10-03"],
  ])("books the activity on the local date (%s)", async (now, expected) => {
    const { repo, readDays } = await setup();
    repo.setReadingCompleted(STORY, true, now);
    expect(readDays().map((day) => day.dateIso)).toEqual([expected]);
  });

  test("undoing keeps the row as reward marker with its original time", async () => {
    const { repo, readMilestone } = await setup();
    repo.setReadingCompleted(STORY, true, DAY_1);

    expect(repo.setReadingCompleted(STORY, false, DAY_2)).toBe(0);

    expect(repo.getCompletedReadingIds().size).toBe(0);
    expect(readMilestone()).toEqual({
      key: KEY,
      status: "in_progress",
      bestScore: 0,
      completedAt: DAY_1.getTime(),
    });
  });

  test("undoing and marking again ten times never pays twice", async () => {
    const { repo, readDays } = await setup();
    repo.setReadingCompleted(STORY, true, DAY_1);
    for (let i = 0; i < 10; i++) {
      repo.setReadingCompleted(STORY, false, DAY_1);
      expect(repo.setReadingCompleted(STORY, true, DAY_1)).toBe(0);
    }
    expect(repo.getCompletedReadingIds()).toEqual(new Set([STORY]));
    expect(readDays()).toEqual([
      expect.objectContaining({ dateIso: "2026-10-03", xpEarned: 25, studySeconds: 60 }),
    ]);
  });

  test("marking twice in a row pays once and stays completed", async () => {
    const { repo, readDays } = await setup();
    expect(repo.setReadingCompleted(STORY, true, DAY_1)).toBe(25);
    expect(repo.setReadingCompleted(STORY, true, DAY_1)).toBe(0);
    expect(repo.getCompletedReadingIds()).toEqual(new Set([STORY]));
    expect(readDays()[0].xpEarned).toBe(25);
  });

  test("undoing and marking again on a later day does not make that day active", async () => {
    const { db, repo, readMilestone, readDays } = await setup();
    repo.setReadingCompleted(STORY, true, DAY_1);
    repo.setReadingCompleted(STORY, false, DAY_2);
    repo.setReadingCompleted(STORY, true, DAY_2);

    expect(readDays().map((day) => day.dateIso)).toEqual(["2026-10-03"]);
    expect(readMilestone()?.completedAt).toBe(DAY_1.getTime());
    expect(new ReminderRepository(db as any).hasPracticedOn(DAY_2)).toBe(false);
  });

  test("a story completed before the update never pays afterwards", async () => {
    const { repo, readDays, insertOldCompletion } = await setup();
    insertOldCompletion();
    expect(repo.setReadingCompleted(STORY, false, DAY_1)).toBe(0);
    expect(repo.setReadingCompleted(STORY, true, DAY_1)).toBe(0);
    expect(repo.getCompletedReadingIds()).toEqual(new Set([STORY]));
    expect(readDays()).toEqual([]);
  });

  test("a story undone before the update has no row and pays once", async () => {
    const { repo, readMilestone } = await setup();
    expect(repo.setReadingCompleted(STORY, false, DAY_1)).toBe(0);
    expect(readMilestone()).toBeUndefined();
    expect(repo.setReadingCompleted(STORY, true, DAY_1)).toBe(25);
    repo.setReadingCompleted(STORY, false, DAY_1);
    expect(repo.setReadingCompleted(STORY, true, DAY_1)).toBe(0);
  });

  test("a failed activity write leaves no milestone, so the reward is not lost", async () => {
    const { repo, sqlDb, readMilestone, readDays } = await setup();
    sqlDb.run(
      `CREATE TRIGGER disk_full BEFORE INSERT ON daily_activity
       BEGIN SELECT RAISE(ABORT, 'disk full'); END;`
    );
    expect(() => repo.setReadingCompleted(STORY, true, DAY_1)).toThrow();
    expect(readMilestone()).toBeUndefined();

    sqlDb.run("DROP TRIGGER disk_full;");
    expect(repo.setReadingCompleted(STORY, true, DAY_1)).toBe(25);
    expect(readDays()[0].xpEarned).toBe(25);
  });

  test("two stories on one day add up on that day, next to earlier practice", async () => {
    const { db, repo, readDays } = await setup();
    db.insert(dailyActivity)
      .values({
        dateIso: "2026-10-03",
        studySeconds: 30,
        reviewsCompleted: 4,
        lessonsCompleted: 1,
        xpEarned: 40,
      })
      .run();
    repo.setReadingCompleted("read_3_1", true, DAY_1);
    repo.setReadingCompleted("read_3_2", true, DAY_1);
    expect(readDays()).toEqual([
      {
        dateIso: "2026-10-03",
        studySeconds: 150,
        reviewsCompleted: 4,
        lessonsCompleted: 1,
        xpEarned: 90,
      },
    ]);
  });

  test("leaves other milestones and reading positions alone", async () => {
    const { db, repo } = await setup();
    const content = new StudyContentRepository(db as any);
    content.recordAlphabetQuizScore(90);
    content.recordScriptLessonCompletion("script_01", 65);
    content.setScriptPhaseSkipped(true);
    db.insert(studyMilestones)
      .values({ key: `chapter_story_${STORY}`, status: "completed", bestScore: 80, completedAt: 5 })
      .run();
    repo.setReadingBookmark(STORY, 3);
    const readOthers = () =>
      db
        .select()
        .from(studyMilestones)
        .all()
        .filter((row) => row.key !== KEY);
    const before = readOthers();

    repo.setReadingCompleted(STORY, true, DAY_1);
    repo.setReadingCompleted(STORY, false, DAY_1);

    expect(readOthers()).toEqual(before);
    expect(before).toHaveLength(4);
    expect(repo.getCompletedReadingIds().size).toBe(0);
    expect(repo.getReadingBookmark(STORY)).toBe(3);
    expect(db.select().from(appMeta).all()).toContainEqual({
      key: `reading_bookmark:${STORY}`,
      value: "3",
    });
  });

  test.each(["", "  "])("rejects the empty id %j without writing", async (id) => {
    const { db, repo, readDays } = await setup();
    expect(() => repo.setReadingCompleted(id, true, DAY_1)).toThrow("readingId");
    expect(db.select().from(studyMilestones).all()).toEqual([]);
    expect(readDays()).toEqual([]);
  });

  test("bookmarks persist, clamp negatives, and list via getAllReadingBookmarks", async () => {
    const { repo } = await setup();

    expect(repo.getReadingBookmark("read_01")).toBe(0);
    repo.setReadingBookmark("read_01", 4);
    repo.setReadingBookmark("read_02", -3);

    expect(repo.getReadingBookmark("read_01")).toBe(4);
    expect(repo.getReadingBookmark("read_02")).toBe(0);
    expect(repo.getAllReadingBookmarks()).toEqual({ read_01: 4, read_02: 0 });
  });
});

describe("reading completion in the progress backup", () => {
  test("swapping which story is read changes the backup signature", async () => {
    const { repo, backup } = await setup();
    repo.setReadingCompleted(STORY, true, DAY_1);
    repo.setReadingCompleted("read_3_2", true, DAY_2);
    repo.setReadingCompleted("read_3_2", false, DAY_2);
    const before = backup.getProgressStateSignature();

    repo.setReadingCompleted(STORY, false, DAY_2);
    repo.setReadingCompleted("read_3_2", true, DAY_2);
    expect(backup.getProgressStateSignature()).not.toBe(before);
  });

  test("undoing and marking again both change the backup signature", async () => {
    const { repo, backup } = await setup();
    repo.setReadingCompleted(STORY, true, DAY_1);
    const completed = backup.getProgressStateSignature();
    repo.setReadingCompleted(STORY, false, DAY_1);
    expect(backup.getProgressStateSignature()).not.toBe(completed);
    repo.setReadingCompleted(STORY, true, DAY_1);
    expect(backup.getProgressStateSignature()).toBe(completed);
  });

  test.each(["startup", "import"] as const)(
    "an undone story survives a %s restore and does not pay again",
    async (mode) => {
      const source = await setup();
      source.repo.setReadingCompleted(STORY, true, DAY_1);
      source.repo.setReadingCompleted(STORY, false, DAY_1);
      const file = inspectProgressBackup(
        serializeProgressBackup(source.backup.exportProgressSnapshot())
      );
      if (file.status !== "ok") throw new Error("Expected a readable backup.");
      expect(file.droppedRows).toBe(0);

      const target = await setup();
      target.backup.restoreProgressSnapshot(file.payload, mode);

      expect(target.readMilestone()).toEqual(source.readMilestone());
      expect(target.repo.getCompletedReadingIds().size).toBe(0);
      expect(target.repo.setReadingCompleted(STORY, true, DAY_2)).toBe(0);
      expect(target.readDays()).toEqual(source.readDays());
    }
  );

  test("a restored completion from an older app stays completed and does not pay", async () => {
    const source = await setup();
    source.insertOldCompletion();
    const target = await setup();
    target.repo.setReadingCompleted(STORY, true, DAY_1);
    target.repo.setReadingCompleted(STORY, false, DAY_1);

    target.backup.restoreProgressSnapshot(source.backup.exportProgressSnapshot());

    expect(target.repo.getCompletedReadingIds()).toEqual(new Set([STORY]));
    target.repo.setReadingCompleted(STORY, false, DAY_1);
    expect(target.repo.setReadingCompleted(STORY, true, DAY_1)).toBe(0);
    expect(target.readDays()).toEqual([]);
  });
});

import { eq, like } from "drizzle-orm";
import { lessonRepository, progressBackupRepository } from "../../../src/core/db/repositories";
import { trackerRepository } from "../../../src/core/db/repositories";
import { dailyActivity, studyMilestones } from "../../../src/db/schema";
import type { LessonSessionMode } from "../../../src/features/lesson/model/lessonCompletionModel";
import { completeLessonRound } from "../../../src/features/lesson/model/lessonRoundCompletion";
import { useBesidePath } from "../../helpers/besidePath";
import { seedCourseLessons } from "../../setup/courseSeed";
import { setupTrackerDb } from "../../setup/trackerHarness";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

let db: Awaited<ReturnType<typeof setupTrackerDb>>;

beforeEach(async () => {
  db = await setupTrackerDb();
  seedCourseLessons(db, [1, 2], 2);
});
afterEach(() => jest.restoreAllMocks());

const finish = (sessionMode: LessonSessionMode) =>
  completeLessonRound({
    id: "lesson_1",
    sessionMode,
    examKey: undefined,
    roundData: null,
    firstTryCorrect: 4,
    firstTryTotal: 4,
    spokenCount: 0,
    onXpEarned: jest.fn(),
  });
const readMarks = () =>
  db.select().from(studyMilestones).where(like(studyMilestones.key, "chapter_practised_%")).all();
const isPractised = (id: string) =>
  lessonRepository.getAllWithProgress().find((lesson) => lesson.id === id)?.isPractised;

test("the first finished round marks the chapter, and later rounds keep that mark", async () => {
  useBesidePath();
  await finish("normal");
  const [first] = readMarks();
  expect(first.key).toBe("chapter_practised_lesson_1");
  await finish("normal");
  await finish("refresh");
  expect(readMarks()).toEqual([first]);
  expect(isPractised("lesson_1")).toBe(true);
  expect(isPractised("lesson_2")).toBe(false);
  expect(db.select().from(dailyActivity).get()?.lessonsCompleted).toBe(3);
});

test("the mark is only there when the round itself was stored", async () => {
  useBesidePath();
  const original = trackerRepository.applyDailyActivity.bind(trackerRepository);
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  jest.spyOn(trackerRepository, "applyDailyActivity").mockImplementation((input, alsoWrite) =>
    original(input, (tx) => {
      alsoWrite?.(tx);
      throw new Error("disk full");
    })
  );
  await finish("normal");
  expect(readMarks()).toHaveLength(0);
  expect(db.select().from(dailyActivity).all()).toHaveLength(0);
});

test.each(["write", "remediation", "speaking"] as const)("a %s round marks nothing", async (m) => {
  useBesidePath();
  await finish(m);
  expect(readMarks()).toHaveLength(0);
});

test("the current path stores and reads no mark", async () => {
  await finish("normal");
  expect(readMarks()).toHaveLength(0);
  expect(isPractised("lesson_1")).toBeUndefined();
});

test("the mark survives an export and a restore", async () => {
  useBesidePath();
  await finish("normal");
  const snapshot = progressBackupRepository.exportProgressSnapshot();
  db.delete(studyMilestones).where(eq(studyMilestones.key, "chapter_practised_lesson_1")).run();
  expect(isPractised("lesson_1")).toBe(false);
  progressBackupRepository.restoreProgressSnapshot(JSON.parse(JSON.stringify(snapshot)));
  expect(isPractised("lesson_1")).toBe(true);
});

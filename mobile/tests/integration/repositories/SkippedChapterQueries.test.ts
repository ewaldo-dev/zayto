import { seedCourseLessons } from "../../setup/courseSeed";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { LessonRepository } from "../../../src/core/db/repositories";
import { examResults, studyMilestones } from "../../../src/db/schema";

async function seedCourse(orders: number[]) {
  const { db } = await createTestDrizzleDb();
  seedCourseLessons(db, orders);
  return { db, repo: new LessonRepository(db as any) };
}

describe("skipped chapter queries", () => {
  test("the dictionary position moves past the chapters of a passed phase", async () => {
    const { db, repo } = await seedCourse([1, 2, 5, 6]);
    expect(repo.getActivePathLessonOrderIndex()).toBe(1);

    db.insert(examResults)
      .values({ examKey: "phase_1", examType: "phase", passed: 1, bestScore: 85, attempts: 1 })
      .run();

    expect(repo.getActivePathLessonOrderIndex()).toBe(5);
  });

  test("isResumed follows the stored mark of exactly that chapter", async () => {
    const { db, repo } = await seedCourse([1, 2]);
    db.insert(studyMilestones)
      .values([
        { key: "chapter_resumed_lesson_2", completedAt: 1000 },
        { key: "chapter_story_lesson_1", completedAt: 1000 },
      ])
      .run();

    expect(repo.getAllWithProgress().map((l) => l.isResumed)).toEqual([false, true]);
  });
});

import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { LessonRepository } from "../../../src/core/db/repositories";
import { examResults, lessons, lessonWords, studyMilestones, words } from "../../../src/db/schema";

async function seedCourse(orders: number[]) {
  const { db } = await createTestDrizzleDb();
  for (const order of orders) {
    const id = `lesson_${order}`;
    const wordId = `w_${order}`;
    db.insert(lessons)
      .values({
        id,
        slug: id,
        titleNl: id,
        titleSuraytLat: id,
        titleSuraytSerto: "",
        locationTheme: "Midyat",
        orderIndex: order,
        coursePart: 1,
        sourceSection: `${order}.1`,
        descriptionNl: id,
      })
      .run();
    db.insert(words)
      .values({
        id: wordId,
        lessonId: id,
        suraytLat: wordId,
        suraytLatSearch: wordId,
        suraytSerto: "ܫܠܳܡܐ",
        suraytSertoUnvocalized: "ܫܠܡܐ",
        partOfSpeech: "noun",
        translationNl: wordId,
        translationEn: wordId,
        translationDe: "",
        audioUrl: `${wordId}.mp3`,
        category: "alledaags",
      })
      .run();
    db.insert(lessonWords).values({ lessonId: id, wordId, orderIndex: 1 }).run();
  }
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

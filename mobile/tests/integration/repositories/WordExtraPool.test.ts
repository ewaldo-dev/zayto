import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { LessonRepository, WordRepository } from "../../../src/core/db/repositories";
import { lessons, lessonWords, words } from "../../../src/db/schema";

function makeWord(id: string, lessonId: string | null) {
  return {
    id,
    lessonId,
    suraytLat: id,
    suraytLatSearch: id,
    suraytSerto: "ܫܠܳܡܐ",
    suraytSertoUnvocalized: "ܫܠܡܐ",
    partOfSpeech: "noun",
    translationNl: id,
    translationEn: id,
    translationDe: "",
    category: "alledaags",
  };
}

async function seedPoolFixture() {
  const { db } = await createTestDrizzleDb();
  db.insert(lessons)
    .values([
      {
        id: "lesson_a",
        slug: "a",
        titleNl: "Les A",
        titleSuraytLat: "A",
        titleSuraytSerto: "",
        locationTheme: "Midyat",
        orderIndex: 1,
        coursePart: 1,
        sourceSection: "1.1",
        descriptionNl: "A",
      },
      {
        id: "lesson_b",
        slug: "b",
        titleNl: "Les B",
        titleSuraytLat: "B",
        titleSuraytSerto: "",
        locationTheme: "Midyat",
        orderIndex: 2,
        coursePart: 1,
        sourceSection: "1.2",
        descriptionNl: "B",
      },
      {
        id: "lesson_c",
        slug: "c",
        titleNl: "Les C",
        titleSuraytLat: "C",
        titleSuraytSerto: "",
        locationTheme: "Midyat",
        orderIndex: 9,
        coursePart: 1,
        sourceSection: "1.9",
        descriptionNl: "C",
      },
      {
        id: "lesson_parked",
        slug: "parked",
        titleNl: "Geparkeerd",
        titleSuraytLat: "P",
        titleSuraytSerto: "",
        locationTheme: "Midyat",
        orderIndex: 98,
        coursePart: 0,
        sourceSection: "",
        descriptionNl: "Parked",
      },
      {
        id: "lesson_parked_order",
        slug: "parked-order",
        titleNl: "Geparkeerd op volgorde",
        titleSuraytLat: "P2",
        titleSuraytSerto: "",
        locationTheme: "Midyat",
        orderIndex: 99,
        coursePart: 1,
        sourceSection: "",
        descriptionNl: "Parked by order",
      },
    ])
    .run();

  db.insert(words)
    .values([
      makeWord("w_a", "lesson_a"),
      makeWord("w_b", "lesson_b"),
      makeWord("w_c", "lesson_c"),
      makeWord("w_parked", "lesson_parked"),
      makeWord("w_parked_order", "lesson_parked_order"),
      makeWord("w_legacy", "lesson_b"),
      makeWord("w_parked_with_active_primary", "lesson_b"),
      makeWord("w_shared_in_current", "lesson_b"),
    ])
    .run();

  db.insert(lessonWords)
    .values([
      { lessonId: "lesson_a", wordId: "w_a", orderIndex: 1 },
      { lessonId: "lesson_b", wordId: "w_b", orderIndex: 1 },
      { lessonId: "lesson_c", wordId: "w_b", orderIndex: 1 },
      { lessonId: "lesson_c", wordId: "w_c", orderIndex: 2 },
      { lessonId: "lesson_parked", wordId: "w_parked", orderIndex: 1 },
      { lessonId: "lesson_parked_order", wordId: "w_parked_order", orderIndex: 1 },
      { lessonId: "lesson_parked", wordId: "w_parked_with_active_primary", orderIndex: 1 },
      { lessonId: "lesson_a", wordId: "w_shared_in_current", orderIndex: 2 },
      { lessonId: "lesson_b", wordId: "w_shared_in_current", orderIndex: 2 },
    ])
    .run();

  return { db };
}

describe("active extra distractor pool", () => {
  test("prefers same-phase active lessons, dedupes, excludes current-lesson words, and never leaks parked-only words", async () => {
    const { db } = await seedPoolFixture();
    const repo = new WordRepository(db as any);

    const phaseOnly = repo.getExtraPoolForLesson("lesson_a", { minOrder: 1, maxOrder: 4 }, 2);
    expect(phaseOnly.map((w) => w.id).sort()).toEqual(["w_b", "w_legacy"]);

    const fullPool = repo.getExtraPoolForLesson("lesson_a", { minOrder: 1, maxOrder: 4 }, 40);
    expect(fullPool.map((w) => w.id).sort()).toEqual(["w_b", "w_c", "w_legacy"]);

    const allActive = repo.getExtraPoolForLesson("lesson_a", null, 40);
    expect(allActive.map((w) => w.id).sort()).toEqual(["w_b", "w_c", "w_legacy"]);

    const pooledIds = new Set(fullPool.map((w) => w.id));
    expect(pooledIds.has("w_parked")).toBe(false);
    expect(pooledIds.has("w_parked_order")).toBe(false);
    expect(pooledIds.has("w_parked_with_active_primary")).toBe(false);
    expect(pooledIds.has("w_shared_in_current")).toBe(false);
  });

  test("getRoundData small-lesson fallback uses the active pool without parked words", async () => {
    const { db } = await seedPoolFixture();
    const repo = new LessonRepository(db as any);

    const round = repo.getRoundData("lesson_a", 4);
    expect(round).not.toBeNull();
    const poolIds = new Set(round!.distractorPool.map((w) => w.id));
    expect(poolIds.has("w_b")).toBe(true);
    expect(poolIds.has("w_legacy")).toBe(true);
    expect(poolIds.has("w_parked")).toBe(false);
    expect(poolIds.has("w_parked_order")).toBe(false);
    expect(poolIds.has("w_parked_with_active_primary")).toBe(false);
  });

  test("orders candidates by distance to the target lesson while keeping tier precedence", async () => {
    const { db } = await seedPoolFixture();
    db.insert(lessons)
      .values([
        {
          id: "lesson_target",
          slug: "target",
          titleNl: "Doel",
          titleSuraytLat: "T",
          titleSuraytSerto: "",
          locationTheme: "Midyat",
          orderIndex: 5,
          coursePart: 1,
          sourceSection: "5.1",
          descriptionNl: "Target",
        },
        {
          id: "lesson_e",
          slug: "e",
          titleNl: "Les E",
          titleSuraytLat: "E",
          titleSuraytSerto: "",
          locationTheme: "Midyat",
          orderIndex: 6,
          coursePart: 1,
          sourceSection: "6.1",
          descriptionNl: "E",
        },
        {
          id: "lesson_f",
          slug: "f",
          titleNl: "Les F",
          titleSuraytLat: "F",
          titleSuraytSerto: "",
          locationTheme: "Midyat",
          orderIndex: 8,
          coursePart: 1,
          sourceSection: "8.1",
          descriptionNl: "F",
        },
      ])
      .run();
    db.insert(words)
      .values([
        makeWord("w_near", "lesson_e"),
        makeWord("w_near_legacy", "lesson_e"),
        makeWord("w_far", "lesson_f"),
      ])
      .run();
    db.insert(lessonWords)
      .values([
        { lessonId: "lesson_e", wordId: "w_near", orderIndex: 1 },
        { lessonId: "lesson_f", wordId: "w_far", orderIndex: 1 },
      ])
      .run();

    const repo = new WordRepository(db as any);
    const nearFirst = repo.getExtraPoolForLesson("lesson_target", { minOrder: 5, maxOrder: 8 }, 3);
    expect(nearFirst.map((w) => w.id)).toEqual(["w_near", "w_far", "w_near_legacy"]);

    const allActive = repo.getExtraPoolForLesson("lesson_target", null, 3);
    expect(allActive[0]?.id).toBe("w_near");
  });

  test("stays deterministic with COALESCE when the excluded lesson does not exist", async () => {
    const { db } = await seedPoolFixture();
    const repo = new WordRepository(db as any);

    const first = repo.getExtraPoolForLesson("missing_lesson", { minOrder: 5, maxOrder: 10 }, 5);
    const second = repo.getExtraPoolForLesson("missing_lesson", { minOrder: 5, maxOrder: 10 }, 5);
    expect(first.map((w) => w.id)).toEqual(second.map((w) => w.id));
    expect(first.length).toBeGreaterThan(0);
  });
});

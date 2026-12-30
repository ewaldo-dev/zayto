import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { AnalyticsRepository } from "../../../src/core/db/repositories/AnalyticsRepository";
import { LessonRepository } from "../../../src/core/db/repositories/LessonRepository";
import { WordRepository } from "../../../src/core/db/repositories/WordRepository";
import {
  alphabetLetters,
  lessons,
  lessonWords,
  SkillPillar,
  srsCards,
  SrsItemType,
  srsItemPillars,
  words,
} from "../../../src/db/schema";

type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];
const DAY_MS = 86_400_000;
const NOW = new Date(2026, 5, 10, 12, 0).getTime();
const WORD_PILLARS: SkillPillar[] = ["vocabulary", "listening", "serto_reading"];
let db: TestDb;

beforeEach(async () => {
  ({ db } = await createTestDrizzleDb());
  jest.useFakeTimers({ now: NOW });
  db.insert(lessons)
    .values({
      id: "lesson_1",
      slug: "lesson_1",
      titleNl: "x",
      titleSuraytLat: "x",
      titleSuraytSerto: "x",
      locationTheme: "x",
      orderIndex: 1,
      descriptionNl: "x",
    })
    .run();
});

afterEach(() => jest.useRealTimers());

function insertCard(
  itemId: string,
  stability: number,
  daysAgo: number,
  pillars: SkillPillar[],
  itemType: SrsItemType = "word"
): void {
  if (itemType === "word") {
    db.insert(words)
      .values({
        id: itemId,
        lessonId: "lesson_1",
        suraytLat: itemId,
        suraytLatSearch: itemId,
        suraytSerto: "x",
        suraytSertoUnvocalized: "x",
        partOfSpeech: "noun",
        translationNl: "x",
        translationEn: "x",
        translationDe: "x",
        audioUrl: "https://example.com/x.mp3",
      })
      .run();
    db.insert(lessonWords).values({ lessonId: "lesson_1", wordId: itemId }).run();
  }
  db.insert(srsCards)
    .values({
      itemId,
      itemType,
      status: "review",
      stability,
      intervalDays: Math.round(stability),
      repetitions: 4,
      correctStreak: 4,
      totalReviews: 4,
      totalCorrect: 4,
      lastReviewedAt: NOW - daysAgo * DAY_MS,
      nextReviewAt: NOW - DAY_MS,
      meaningQualified: 1,
    })
    .run();
  for (const skillPillar of pillars) {
    db.insert(srsItemPillars).values({ itemId, skillPillar, passedAt: 1 }).run();
  }
}

function insertWordSet(): void {
  insertCard("w_mastered", 30, 2, WORD_PILLARS);
  insertCard("w_almost", 30, 2, ["vocabulary", "listening"]);
  insertCard("w_faded", 30, 90, WORD_PILLARS);
  insertCard("w_weak", 5, 2, WORD_PILLARS);
}

describe("mastery is derived when it is read", () => {
  test("vocabulary breakdown splits every word over one bucket", () => {
    insertWordSet();
    db.insert(srsCards).values({ itemId: "w_new", nextReviewAt: 0 }).run();
    const breakdown = new AnalyticsRepository(db as never).getVocabularyBreakdown(NOW);
    expect(breakdown).toMatchObject({
      total: 5,
      newCount: 1,
      learningCount: 0,
      reviewCount: 2,
      almostMasteredCount: 1,
      masteredCount: 1,
    });
  });

  test("lesson progress counts mastered words only", () => {
    insertWordSet();
    const [lesson] = new LessonRepository(db as never).getAllWithProgress();
    expect(lesson).toMatchObject({ learnedWords: 4, masteredWords: 1 });
  });

  test("the dictionary uses the same steps as the vocabulary breakdown", () => {
    insertWordSet();
    const catalog = new WordRepository(db as never).getDictionaryCatalog();
    expect(Object.fromEntries(catalog.map((e) => [e.word.id, e.learningState]))).toEqual({
      w_almost: "almost_mastered",
      w_faded: "review",
      w_mastered: "mastered",
      w_weak: "review",
    });
  });

  test("the dictionary signature expires overnight, because mastery can fade unseen", () => {
    insertWordSet();
    const repo = new WordRepository(db as never);
    const today = repo.getDictionaryProgressSignature();
    expect(repo.getDictionaryProgressSignature()).toBe(today);
    jest.setSystemTime(NOW + DAY_MS);
    expect(repo.getDictionaryProgressSignature()).not.toBe(today);
  });

  test("review cards carry the derived status and the current streak", () => {
    insertWordSet();
    const queue = new AnalyticsRepository(db as never).getDueReviewQueue(10, NOW);
    expect(Object.fromEntries(queue.map((card) => [card.word.id, card.status]))).toEqual({
      w_mastered: "mastered",
      w_almost: "almost_mastered",
      w_faded: "review",
      w_weak: "review",
    });
    expect(queue.every((card) => card.correctStreak === 4)).toBe(true);
  });

  test("script progress asks base letters for two pillars and variants for one", () => {
    const letter = {
      orderLatin: 1,
      nameLat: "x",
      latinChar: "x",
      latinUpper: "X",
      phoneticValue: "x",
      sertoIsolated: "x",
    };
    db.insert(alphabetLetters)
      .values([
        { ...letter, id: "l_base", orderSyriac: 1 },
        { ...letter, id: "l_base_one", orderSyriac: 2 },
        { ...letter, id: "l_variant", orderSyriac: 3, isVariant: 1 },
      ])
      .run();
    insertCard("l_base", 30, 1, ["serto_reading", "listening"], "letter");
    insertCard("l_base_one", 30, 1, ["serto_reading"], "letter");
    insertCard("l_variant", 30, 1, ["serto_reading"], "letter");
    const breakdown = new AnalyticsRepository(db as never).getScriptMasteryBreakdown();
    expect(breakdown.baseLetters).toMatchObject({ learned: 2, mastered: 1 });
    expect(breakdown.variants).toMatchObject({ learned: 1, mastered: 1 });
    expect(breakdown.allItems.find((item) => item.id === "l_base_one")?.status).toBe(
      "almost_mastered"
    );
  });
});

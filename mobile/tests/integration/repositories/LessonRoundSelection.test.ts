import fs from "fs";
import path from "path";
import { act, renderHook } from "@testing-library/react-native";
import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sql-js";
import initSqlJs from "sql.js";
import { examRepository, lessonRepository } from "../../../src/core/db/repositories";
import { getDb } from "../../../src/db/client";
import {
  ensureAdditiveCoreColumns,
  ensureRuntimeTables,
  ensureSentenceSchema,
} from "../../../src/db/clientSchemaBootstrap";
import * as schema from "../../../src/db/schema";
import { ensureSrsSchema } from "../../../src/db/srsSchemaBootstrap";
import { showsFirstRound } from "../../../src/engine/lessonStartModel";
import { useDashboardSnapshot } from "../../../src/features/dashboard/hooks/useDashboardSnapshot";
import { loadLessonRoundForMode } from "../../../src/features/lesson/model/lessonRoundLoader";
import { useBesidePath } from "../../helpers/besidePath";
import { seedCourseLessons } from "../../setup/courseSeed";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";
import { setupTrackerDb } from "../../setup/trackerHarness";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));
jest.mock("expo-router", () => ({ useFocusEffect: jest.fn() }));

type Db = Awaited<ReturnType<typeof setupTrackerDb>>;

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, idx) => from + idx);

/** A dialogue sentence that needs every one of these words. */
function addSentence(db: Db, lessonId: string, wordIds: string[]) {
  const id = `s_${lessonId}`;
  db.insert(schema.sentences)
    .values({
      id,
      lessonId,
      sourceSection: "1.1",
      suraytLat: wordIds.join(" "),
      suraytSerto: "ܫܠܳܡܐ",
      suraytSertoUnvocalized: "ܫܠܡܐ",
      translationNl: "Een zin",
      translationEn: "",
      translationDe: "",
      category: "dialoog",
      audioUrl: `${id}.mp3`,
      audioVerified: 1,
      wordTokensJson: JSON.stringify(wordIds),
      sentenceKind: "conversation",
      audioBytes: 38_000,
      buildChunksJson: JSON.stringify(
        range(1, 4).map((n) => ({ serto: "ܫܠܳܡܐ", latin: `deel ${n}` }))
      ),
    })
    .run();
  db.insert(schema.sentenceWords)
    .values(wordIds.map((wordId) => ({ sentenceId: id, tokenNorm: wordId, wordId, isCore: 1 })))
    .run();
}

const LEARNED_CARD = {
  status: "review" as const,
  repetitions: 2,
  correctStreak: 2,
  meaningQualified: 1,
};

function learn(db: Pick<Db, "insert">, wordIds: string[]) {
  for (const itemId of wordIds) {
    db.insert(schema.srsCards)
      .values({ itemId, itemType: "word", nextReviewAt: 0, ...LEARNED_CARD })
      .onConflictDoUpdate({ target: schema.srsCards.itemId, set: LEARNED_CARD })
      .run();
  }
}

/** The new words of the real round, counted from the learner's cards and not from the planner. */
function countNewWordsInRound(lessonId: string, learned: ReadonlySet<string>): number {
  const round = loadLessonRoundForMode(lessonId, "normal", undefined, false).roundData;
  return round!.batchWords.filter((word) => !learned.has(word.id)).length;
}

const lessonOf = (id: string) => lessonRepository.getAllWithProgress().find((l) => l.id === id)!;

describe("the word count of the next round", () => {
  test.each<[string, number, string[], string[], number]>([
    ["no dialogue sentence", 7, [], [], 4],
    ["a sentence with 5 new words", 7, ["w_2_1", "w_2_2", "w_2_3", "w_2_5", "w_2_6"], [], 5],
    [
      "a sentence with 5 new words and one known from an earlier lesson",
      7,
      ["w_1_1", "w_2_1", "w_2_2", "w_2_3", "w_2_5", "w_2_6"],
      ["w_1_1"],
      5,
    ],
    [
      "a sentence with 3 new words and two known ones, filled up with a new word",
      7,
      ["w_1_1", "w_1_2", "w_2_1", "w_2_5", "w_2_6"],
      ["w_1_1", "w_1_2"],
      4,
    ],
    [
      "a sentence with a word of this lesson that is known already",
      7,
      ["w_2_1", "w_2_2", "w_2_3", "w_2_5", "w_2_6"],
      ["w_2_1"],
      4,
    ],
    ["known words that fill up the round do not count", 4, [], ["w_2_1", "w_2_2"], 2],
    ["a lesson with 3 words", 3, [], [], 3],
  ])("%s", async (_name, wordsPerLesson, sentenceWords, learned, expected) => {
    const db = await setupTrackerDb();
    seedCourseLessons(db, [1, 2], wordsPerLesson);
    if (sentenceWords.length > 0) addSentence(db, "lesson_2", sentenceWords);
    learn(db, learned);

    expect(lessonRepository.countNextRoundNewWords(lessonOf("lesson_2"))).toBe(expected);
    expect(countNewWordsInRound("lesson_2", new Set(learned))).toBe(expected);
  });

  test("matches the real round in every chapter of the bundled course", async () => {
    const SQL = await initSqlJs({
      locateFile: (file: string) => require.resolve(`sql.js/dist/${file}`),
    });
    const sqlDb = new SQL.Database(
      fs.readFileSync(path.resolve(__dirname, "../../../assets/database/surayt.db"))
    );
    const adapter = createRawSqliteAdapter(sqlDb);
    ensureRuntimeTables(adapter);
    ensureAdditiveCoreColumns(adapter);
    ensureSentenceSchema(adapter);
    ensureSrsSchema(adapter);
    const db = drizzle(sqlDb, { schema });
    jest.mocked(getDb).mockReturnValue(db as never);

    const learned = new Set<string>();
    const lessons = lessonRepository.getAllWithProgress();
    expect(lessons.length).toBeGreaterThan(40);
    for (const lesson of lessons) {
      const count = lessonRepository.countNextRoundNewWords(lesson);
      expect([lesson.id, count]).toEqual([lesson.id, countNewWordsInRound(lesson.id, learned)]);
      // The next chapter meets a learner who knows a part of this one.
      const known = lessonRepository.getRoundData(lesson.id)!.batchWords.map((word) => word.id);
      learn(db as never, known);
      known.forEach((id) => learned.add(id));
    }
    sqlDb.close();
  });
});

describe("the count on the start screen", () => {
  async function openStart(prepare: (db: Db) => void = () => {}) {
    const db = await setupTrackerDb();
    seedCourseLessons(db, [1, 2], 7);
    examRepository.recordOutcome({
      examKey: "phase_script",
      examType: "script_phase",
      passed: true,
      level: "normal",
      scorePct: 90,
      missedWordIds: [],
    });
    prepare(db);
    const { result } = await renderHook(() => useDashboardSnapshot());
    return { db, result };
  }

  test("is read for a new lesson without known words, and again on return", async () => {
    const { db, result } = await openStart();
    expect(result.current.firstRoundNewWords).toBe(4);
    addSentence(db, "lesson_1", ["w_1_1", "w_1_2", "w_1_3", "w_1_5", "w_1_6"]);
    await act(async () => result.current.refreshSnapshot());
    expect(result.current.firstRoundNewWords).toBe(5);
    learn(db, ["w_1_1"]);
    await act(async () => result.current.refreshSnapshot());
    expect(result.current.firstRoundNewWords).toBeNull();
  });

  test("is not read when the card shows known words instead", async () => {
    const count = jest.spyOn(lessonRepository, "countNextRoundNewWords");
    const { result } = await openStart((db) => {
      // Lesson 2 is next and shares one word with lesson 1, so it has a head start.
      db.insert(schema.lessonWords)
        .values({ lessonId: "lesson_2", wordId: "w_1_1", orderIndex: 9 })
        .run();
      learn(db, ["w_1_1"]);
      examRepository.recordOutcome({
        examKey: "chapter_lesson_1",
        examType: "chapter",
        passed: true,
        level: "normal",
        scorePct: 90,
        missedWordIds: [],
      });
    });
    const action = result.current.progress.primaryAction;
    expect(action).toMatchObject({ kind: "lesson", lesson: { id: "lesson_2", learnedWords: 1 } });
    expect(action?.kind === "lesson" && showsFirstRound(action.lesson)).toBe(false);
    expect(result.current.firstRoundNewWords).toBeNull();
    expect(count).not.toHaveBeenCalled();
    count.mockRestore();
  });

  test("a failed read only leaves the line out", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const count = jest.spyOn(lessonRepository, "countNextRoundNewWords").mockImplementation(() => {
      throw new Error("database is locked");
    });
    const { result } = await openStart();
    expect(result.current.firstRoundNewWords).toBeNull();
    expect(result.current.progress.primaryAction?.kind).toBe("lesson");
    count.mockRestore();
    warn.mockRestore();
  });
});

describe("the order of a round beside the script", () => {
  afterEach(() => jest.restoreAllMocks());

  const batchIds = () =>
    loadLessonRoundForMode("lesson_2", "normal", undefined, false).roundData!.batchWords.map(
      (word) => word.id
    );

  async function openChapter() {
    const db = await setupTrackerDb();
    seedCourseLessons(db, [1, 2], 7);
    db.update(schema.words).set({ priorityTier: 2 }).run();
    db.update(schema.words)
      .set({ priorityTier: 1 })
      .where(inArray(schema.words.id, ["w_2_6", "w_2_7"]))
      .run();
    addSentence(db, "lesson_2", ["w_2_3", "w_2_5", "w_2_6"]);
    return db;
  }

  test("follows the chapter, whatever the tier or the sentence asks for", async () => {
    useBesidePath();
    const db = await openChapter();
    expect(batchIds()).toEqual(["w_2_1", "w_2_2", "w_2_3", "w_2_4"]);
    learn(db, ["w_2_1", "w_2_2", "w_2_3", "w_2_4"]);
    expect(batchIds().slice(0, 3)).toEqual(["w_2_5", "w_2_6", "w_2_7"]);
    expect(lessonRepository.countNextRoundNewWords(lessonOf("lesson_2"))).toBe(3);
  });

  test("keeps the order when a sentence does fit the next four words", async () => {
    useBesidePath();
    const db = await setupTrackerDb();
    seedCourseLessons(db, [1, 2], 7);
    addSentence(db, "lesson_2", ["w_2_4", "w_2_2"]);
    expect(batchIds()).toEqual(["w_2_1", "w_2_2", "w_2_3", "w_2_4"]);
  });

  test("still puts tier 1 and the sentence first on the current path", async () => {
    await openChapter();
    expect(batchIds()).toEqual(["w_2_6", "w_2_3", "w_2_5", "w_2_7"]);
  });
});

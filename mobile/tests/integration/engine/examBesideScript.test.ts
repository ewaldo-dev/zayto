import fs from "fs";
import path from "path";
import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sql-js";
import initSqlJs from "sql.js";
import { lessonRepository } from "../../../src/core/db/repositories";
import { getDb } from "../../../src/db/client";
import * as schema from "../../../src/db/schema";
import { ensureSrsSchema } from "../../../src/db/srsSchemaBootstrap";
import {
  buildReplacementQuestion,
  evaluateExam,
  type ExamQuestion,
  generateChapterExam,
  generatePhaseExam,
  isLetterExamQuestion,
} from "../../../src/engine/examEngine";
import * as reader from "../../../src/engine/learningProgressReader";
import { SCRIPT_ROUNDS } from "../../../src/features/alphabet/engine/scriptRounds";
import { buildExamScoreRows } from "../../../src/features/exam/model/examResultModel";
import { FULL_SERTO_ACCESS, isSertoOpen } from "../../../src/engine/scriptReadiness";
import { tryRestoreExamSession } from "../../../src/features/exam/model/examSessionRestore";
import { useBesidePath } from "../../helpers/besidePath";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

let bytes: Uint8Array;
let SQL: Awaited<ReturnType<typeof initSqlJs>>;
let db: ReturnType<typeof drizzle<typeof schema>>;

beforeAll(async () => {
  const root = path.resolve(__dirname, "../../..");
  const wasm = fs.readFileSync(path.join(root, "node_modules/sql.js/dist/sql-wasm.wasm"));
  SQL = await initSqlJs({
    wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength),
  });
  bytes = fs.readFileSync(path.join(root, "assets/database/surayt.db"));
});

beforeEach(() => {
  const sqlDb = new SQL.Database(bytes);
  sqlDb.exec("ALTER TABLE srs_cards ADD COLUMN meaning_qualified INTEGER NOT NULL DEFAULT 0");
  ensureSrsSchema(createRawSqliteAdapter(sqlDb));
  db = drizzle(sqlDb, { schema });
  jest.mocked(getDb).mockReturnValue(db as never);
});
afterEach(() => jest.restoreAllMocks());

const PILLARS = ["serto_reading", "listening", "production"];
const LATIN_TYPES = ["audio_only", "dialogue_listen", "nl_to_surayt_type"];

function enter(isScriptExamPassed: boolean, goal: "speak" | "read_write" = "speak") {
  useBesidePath();
  jest.spyOn(reader, "readSertoAccess").mockReturnValue({
    track: "beside",
    goal,
    isScriptExamPassed,
    isOpen: () => isScriptExamPassed,
  });
}

const firstLessonId = () => lessonRepository.getByPhaseRange(1, 1)[0].id;
const typesOf = (questions: ExamQuestion[]) => new Set(questions.map((q) => q.type as string));
const countOf = (questions: ExamQuestion[], pillar: string) =>
  questions.filter((q) => q.pillar === pillar).length;

/** Takes the audio away from every word of the first chapters, except `keep` of them. */
function silence(keep: number) {
  const ids = db.select({ id: schema.words.id }).from(schema.words).all();
  const silent = ids.slice(keep).map((row) => row.id);
  for (let i = 0; i < silent.length; i += 400) {
    db.update(schema.words)
      .set({ audioUrl: null, audioAltUrl: null })
      .where(inArray(schema.words.id, silent.slice(i, i + 400)))
      .run();
  }
}

describe("an exam before the script exam", () => {
  it.each(["speak", "read_write"] as const)("has no Serto for the goal %s", (goal) => {
    enter(false, goal);
    for (let attempt = 0; attempt < 4; attempt++) {
      const chapter = generateChapterExam(firstLessonId(), attempt)!.questions;
      const phase = generatePhaseExam(101, attempt)!.questions;
      for (const question of [...chapter, ...phase]) {
        expect(LATIN_TYPES).toContain(question.type);
        expect(question.examScriptMode).toBe("latin");
      }
      expect(chapter).toHaveLength(12);
      expect(phase).toHaveLength(24);
      expect(countOf(phase, "listening")).toBe(12);
    }
  });

  it("types every silent word, and listens only as far as there is audio", () => {
    enter(false);
    silence(0);
    const { questions } = generateChapterExam(firstLessonId())!;
    expect(typesOf(questions)).toEqual(new Set(["nl_to_surayt_type"]));
  });

  it("stays Latin after the script exam, also for a replacement", () => {
    enter(false);
    const lessonId = firstLessonId();
    const { questions } = generateChapterExam(lessonId)!;
    enter(true);
    const restored = tryRestoreExamSession(
      {
        examLevel: "normal",
        questionsJson: JSON.stringify(questions),
        answersJson: "[]",
        currentIndex: 0,
        leaveWarnings: 0,
        startedAt: Date.now(),
        timeLimitSec: 240,
      } as never,
      evaluateExam as never
    )!;
    const restoredQuestions = restored.questions as unknown as ExamQuestion[];
    for (const question of restoredQuestions) {
      const fresh = buildReplacementQuestion(question, restoredQuestions, "chapter", lessonId);
      expect(LATIN_TYPES).toContain(fresh.type);
      expect(fresh.examScriptMode).toBe("latin");
    }
  });
});

describe("an exam after the script exam", () => {
  it("asks for reading, listening, and building in Serto when that is the goal", () => {
    enter(true, "read_write");
    for (const exam of [generateChapterExam(firstLessonId())!, generatePhaseExam(101)!]) {
      const types = typesOf(exam.questions);
      expect(types.has("nl_to_surayt_type")).toBe(false);
      expect(types.has("serto_tile_build")).toBe(true);
      expect(types.has("serto_only_to_nl")).toBe(true);
    }
    silence(0);
    const { questions } = generateChapterExam(firstLessonId())!;
    expect(countOf(questions, "listening")).toBe(0);
    expect(countOf(questions, "serto_reading")).toBeGreaterThan(0);
  });

  it("reads, listens, and makes words for the goal to speak, without loose letters", () => {
    enter(true);
    const chapter = generateChapterExam(firstLessonId())!.questions;
    expect(PILLARS.map((pillar) => countOf(chapter, pillar))).toEqual([5, 3, 4]);
    const phase = generatePhaseExam(101)!.questions;
    expect(PILLARS.map((pillar) => countOf(phase, pillar))).toEqual([8, 8, 8]);
    expect(typesOf(phase).has("letter_to_sound")).toBe(false);
    silence(0);
    const silent = generateChapterExam(firstLessonId())!.questions;
    expect(PILLARS.map((pillar) => countOf(silent, pillar))).toEqual([5, 0, 7]);
  });
});

describe("an exam while the letters are still being learned", () => {
  /** Every letter of the first three script lessons, and none of the soft ones. */
  const LETTERS = SCRIPT_ROUNDS.slice(0, 9).flatMap(({ orders }) => orders);

  function know(orders: readonly number[]) {
    const learnedLetters = new Set(orders);
    useBesidePath();
    jest.spyOn(reader, "readSertoAccess").mockReturnValue({
      track: "beside",
      goal: "speak",
      isScriptExamPassed: false,
      learnedLetters,
      isOpen: (serto) => isSertoOpen(serto, learnedLetters),
    });
  }

  const restore = (questions: ExamQuestion[]) =>
    tryRestoreExamSession(
      {
        examLevel: "normal",
        questionsJson: JSON.stringify(questions),
        answersJson: "[]",
        currentIndex: 0,
        leaveWarnings: 0,
        startedAt: Date.now(),
        timeLimitSec: 480,
      } as never,
      evaluateExam as never
    )!.questions as unknown as ExamQuestion[];

  it("asks no Serto with an unknown letter, and at most two loose letters in a phase", () => {
    const known = new Set(LETTERS);
    know(LETTERS);
    for (let attempt = 0; attempt < 4; attempt++) {
      const chapter = generateChapterExam(firstLessonId(), attempt)!.questions;
      const phase = generatePhaseExam(101, attempt)!.questions;
      expect(chapter.some(isLetterExamQuestion)).toBe(false);
      expect(phase.filter(isLetterExamQuestion)).toHaveLength(2);
      expect(PILLARS.map((pillar) => countOf(phase, pillar))).toEqual([8, 8, 8]);
      for (const question of [...chapter, ...phase]) {
        if (isLetterExamQuestion(question)) {
          expect(isSertoOpen(question.letter.serto, known)).toBe(true);
        } else if (question.type === "serto_only_to_nl" || question.type === "serto_tile_build") {
          expect(isSertoOpen(question.word.suraytSerto, known)).toBe(true);
        }
        for (const tile of question.extraDistractorTiles ?? []) {
          expect(isSertoOpen(tile, known)).toBe(true);
        }
      }
    }
  });

  it("replaces a question within its own part, also after new letters", () => {
    know(LETTERS);
    const questions = restore(generatePhaseExam(101)!.questions);
    know(SCRIPT_ROUNDS.flatMap(({ orders }) => orders));
    for (const question of questions) {
      const fresh = buildReplacementQuestion(question, questions, "phase", "101");
      expect(fresh.pillar).toBe(question.pillar);
      expect(fresh.examScriptMode).toBe("mixed");
      if (isLetterExamQuestion(question)) {
        expect(fresh.type).toBe("letter_to_sound");
        expect(fresh.id).not.toBe(question.id);
      }
    }
  });

  it("keeps a few readable words without a minimum, also after new letters", () => {
    know([1, 2, 4, 7, 9, 10, 11]);
    const questions = generateChapterExam(firstLessonId())!.questions.map((q) => ({
      ...q,
      examScriptMode: "mixed_few" as const,
      pillar: q.id.startsWith("q_1_") ? ("serto_reading" as const) : ("production" as const),
    })) as ExamQuestion[];
    know(LETTERS);
    const answers = questions.map((q) => ({
      questionId: q.id,
      isCorrect: q.pillar !== "serto_reading",
    }));
    const result = evaluateExam(restore(questions), answers as never, "normal");
    expect(result.passed).toBe(true);
    expect(result.pillarScores[0]).toMatchObject({ correct: 0, total: 1, hasMinimum: false });
    expect(buildExamScoreRows(result.pillarScores)[0]).toMatchObject({ state: "neutral" });
  });

  it("scores a missed letter without a word to practise", () => {
    know(LETTERS);
    const letter = generatePhaseExam(101)!.questions.find(isLetterExamQuestion)!;
    const result = evaluateExam([letter], [], "normal");
    expect(result.missedQuestions).toEqual([letter]);
    expect(result.missedWordIds).toEqual([]);
  });
});

describe("the path that teaches the script first", () => {
  it("stores the same questions as before, without a mode", () => {
    expect(reader.readSertoAccess()).toBe(FULL_SERTO_ACCESS);
    const lessonId = firstLessonId();
    const { questions } = generateChapterExam(lessonId)!;
    expect(questions.some((q) => "examScriptMode" in q)).toBe(false);
    expect(countOf(questions, "serto_reading")).toBeGreaterThanOrEqual(3);
    const replaced = buildReplacementQuestion(questions[0], questions, "chapter", lessonId);
    expect("examScriptMode" in replaced).toBe(false);
  });
});

import fs from "fs";
import path from "path";
import initSqlJs from "sql.js";
import { drizzle } from "drizzle-orm/sql-js";
import { lessonRepository, wordRepository } from "../../../src/core/db/repositories";
import { getDb } from "../../../src/db/client";
import * as schema from "../../../src/db/schema";
import { ensureSrsSchema } from "../../../src/db/srsSchemaBootstrap";
import {
  generateChapterExam,
  generatePhaseExam,
  isDialogueExamQuestion,
  isWordExamQuestion,
} from "../../../src/engine/examEngine";
import { getLearningPath } from "../../../src/engine/learningPathMeta";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";

const LEARNING_PHASES = getLearningPath().phases;

jest.mock("../../../src/db/client", () => ({
  getDb: jest.fn(),
}));

// An in-memory copy of the bundled course: the asset itself is only read.
beforeAll(async () => {
  const root = path.resolve(__dirname, "../../..");
  const wasm = fs.readFileSync(path.join(root, "node_modules/sql.js/dist/sql-wasm.wasm"));
  const SQL = await initSqlJs({
    wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength),
  });
  const sqlDb = new SQL.Database(fs.readFileSync(path.join(root, "assets/database/surayt.db")));
  // The app adds this column on first start; the bundled asset does not have it yet.
  sqlDb.exec("ALTER TABLE srs_cards ADD COLUMN meaning_qualified INTEGER NOT NULL DEFAULT 0");
  ensureSrsSchema(createRawSqliteAdapter(sqlDb));
  jest.mocked(getDb).mockReturnValue(drizzle(sqlDb, { schema }) as never);
});

function readExam(phaseId: number, attempt: number) {
  const exam = generatePhaseExam(phaseId, attempt);
  const questions = exam?.questions ?? [];
  return {
    total: questions.length,
    wordIds: questions.flatMap((q) => (isWordExamQuestion(q) ? [q.word.id] : [])),
    sentenceIds: questions.flatMap((q) => (isDialogueExamQuestion(q) ? [q.sentence.id] : [])),
  };
}

function countByPillar(questions: readonly { pillar: string }[]) {
  const counts: Record<string, number> = {};
  for (const { pillar } of questions) counts[pillar] = (counts[pillar] ?? 0) + 1;
  return counts;
}

describe("phase exam rotation on the bundled course", () => {
  test.each(LEARNING_PHASES.map((phase) => [phase.id, phase] as const))(
    "phase %i spreads its questions evenly and repeats no word in four attempts",
    (phaseId, phase) => {
      const ownerByWord = new Map<string, string>();
      for (const lesson of lessonRepository.getByPhaseRange(phase.minOrder, phase.maxOrder)) {
        for (const word of wordRepository.getForLesson(lesson.id)) {
          if (!ownerByWord.has(word.id)) ownerByWord.set(word.id, lesson.id);
        }
      }
      const chapterCount = new Set(ownerByWord.values()).size;
      const seen = new Set<string>();

      for (let attempt = 0; attempt < 4; attempt++) {
        const exam = readExam(phaseId, attempt);
        expect(exam.total).toBe(20);

        const perChapter = new Map<string, number>();
        for (const id of exam.wordIds) {
          expect(seen.has(id)).toBe(false);
          seen.add(id);
          const owner = ownerByWord.get(id) as string;
          perChapter.set(owner, (perChapter.get(owner) ?? 0) + 1);
        }
        const counts = [...perChapter.values()];
        expect(counts).toHaveLength(chapterCount);
        expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
      }
    }
  );

  test("the same attempt asks the same words and the next one asks other dialogues", () => {
    const first = readExam(1, 0);
    expect(readExam(1, 0).wordIds.sort()).toEqual(first.wordIds.sort());

    const second = readExam(1, 1);
    expect(first.sentenceIds.length).toBeGreaterThan(0);
    expect(second.sentenceIds.filter((id) => first.sentenceIds.includes(id))).toEqual([]);
  });

  test("a phase exam with two dialogues has 4 reading, 6 listening and 10 production", () => {
    const questions = generatePhaseExam(1, 0)?.questions ?? [];
    expect(questions.filter(isDialogueExamQuestion)).toHaveLength(2);
    expect(countByPillar(questions)).toEqual({ serto_reading: 4, listening: 6, production: 10 });
  });

  test("a chapter exam without learned earlier words keeps 12 questions from its own chapter", () => {
    const [, lesson] = lessonRepository.getByPhaseRange(5, 8);
    const ownIds = new Set(wordRepository.getForLesson(lesson.id).map((w) => w.id));
    const questions = generateChapterExam(lesson.id)?.questions ?? [];

    expect(questions).toHaveLength(12);
    expect(countByPillar(questions)).toEqual({ serto_reading: 3, listening: 3, production: 6 });
    for (const q of questions) {
      expect(isWordExamQuestion(q) && ownIds.has(q.word.id)).toBe(true);
    }
  });
});

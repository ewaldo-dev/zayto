import fs from "fs";
import path from "path";
import initSqlJs from "sql.js";
import { drizzle } from "drizzle-orm/sql-js";
import { eq } from "drizzle-orm";
import * as schema from "../../../src/db/schema";
import { ensureSrsSchema } from "../../../src/db/srsSchemaBootstrap";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";
import { BUNDLED_CONTENT_VERSION } from "../../../src/db/client";
import { LessonRepository } from "../../../src/core/db/repositories/LessonRepository";
import {
  countRawSpokenWords,
  evaluateSentenceCoreKnowledge,
  MAX_DIALOGUE_WORDS,
  MAX_DISTRACTOR_WORD_DELTA,
} from "../../../src/engine/dialogueSelector";
import { buildLessonSteps, isDialogueLessonStep } from "../../../src/engine/lessonSession";
import { FIRST_RENEWED_CHAPTER_ID } from "../../../src/engine/renewedLearningPath";
import { normalizeAudioFilenameKey } from "../../../src/engine/sentenceEligibility";

const BUNDLED_DB_PATH = path.resolve(__dirname, "../../../assets/database/surayt.db");

async function openReadOnlyBundledDb() {
  const SQL = await initSqlJs({
    locateFile: (file: string) => require.resolve(`sql.js/dist/${file}`),
  });
  const fileBuffer = fs.readFileSync(BUNDLED_DB_PATH);
  const sqlDb = new SQL.Database(fileBuffer);
  ensureSrsSchema(createRawSqliteAdapter(sqlDb));
  try {
    sqlDb.run("ALTER TABLE srs_cards ADD COLUMN meaning_qualified INTEGER NOT NULL DEFAULT 0;");
  } catch {
    // Column already exists
  }
  const db = drizzle(sqlDb, { schema });
  return { db, sqlDb };
}

describe("Bundled surayt.db dialogue invariants", () => {
  it("enforces data hygiene, blocks s_u06_30303a16ba in lesson_06_bayto, and guarantees 0 unknown core + delta <= 3 across all lessons", async () => {
    const { db, sqlDb } = await openReadOnlyBundledDb();
    try {
      // 0. Bundled JS content version must exactly match app_meta.content_version in surayt.db
      const versionRow = db
        .select()
        .from(schema.appMeta)
        .where(eq(schema.appMeta.key, "content_version"))
        .get();
      expect(Number(versionRow?.value)).toBe(BUNDLED_CONTENT_VERSION);

      // 1. Verified typo fix and fragment/narrative classifications
      const typoWord = db
        .select()
        .from(schema.words)
        .where(eq(schema.words.id, "w_u06_azzn_bccd27"))
        .get();
      expect(typoWord?.translationNl).toBe("ze zijn gegaan");

      const architectSent = db
        .select()
        .from(schema.sentences)
        .where(eq(schema.sentences.id, "s_u06_30303a16ba"))
        .get();
      expect(architectSent?.sentenceKind).toBe("narrative");

      const fragmentSent = db
        .select()
        .from(schema.sentences)
        .where(eq(schema.sentences.id, "s_u06_e8131cd0f0"))
        .get();
      expect(fragmentSent?.sentenceKind).toBe("fragment");

      // 2. Zero duplicate MP3 basenames across sentences
      const allSentences = db.select().from(schema.sentences).all();
      const seenMp3 = new Set<string>();
      for (const s of allSentences) {
        const fname = normalizeAudioFilenameKey(s.audioUrl);
        if (!fname) continue;
        expect(seenMp3.has(fname)).toBe(false);
        seenMp3.add(fname);
      }

      // 3. Simulate linear progression over the path and the parked chapters, Alphabet I completed
      const allLessons = db
        .select()
        .from(schema.lessons)
        .all()
        .sort((a, b) => a.orderIndex - b.orderIndex || a.id.localeCompare(b.id));
      const allLessonWords = db.select().from(schema.lessonWords).all();
      const wordsByLesson = new Map<string, string[]>();
      for (const lw of allLessonWords) {
        const list = wordsByLesson.get(lw.lessonId) ?? [];
        list.push(lw.wordId);
        wordsByLesson.set(lw.lessonId, list);
      }

      // Mark Alphabet I (including "plan") as mastered to verify tier-3 never leaks
      for (const wid of wordsByLesson.get("lesson_01_olafbeth-1") ?? []) {
        db.insert(schema.srsCards)
          .values({
            itemId: wid,
            itemType: "word",
            status: "review",
            repetitions: 3,
            correctStreak: 3,
            lapses: 0,
            intervalDays: 10,
            nextReviewAt: 0,
            meaningQualified: 1,
          })
          .onConflictDoNothing()
          .run();
      }

      const repo = new LessonRepository(db as any);
      const sentenceById = new Map(allSentences.map((s) => [s.id, s]));

      for (const lesson of allLessons) {
        const lessonWordIds = wordsByLesson.get(lesson.id) ?? [];
        // Learn first 8 words of current lesson so Block D gate is open
        for (const wid of lessonWordIds.slice(0, 8)) {
          db.insert(schema.srsCards)
            .values({
              itemId: wid,
              itemType: "word",
              status: "learning",
              repetitions: 1,
              correctStreak: 1,
              lapses: 0,
              intervalDays: 1,
              nextReviewAt: 0,
              meaningQualified: 1,
            })
            .onConflictDoUpdate({
              target: schema.srsCards.itemId,
              set: { repetitions: 1, meaningQualified: 1 },
            })
            .run();
        }

        const round = repo.getRoundData(lesson.id, 4);
        if (round && round.batchWords.length > 0) {
          const steps = buildLessonSteps(
            round.batchWords,
            round.distractorPool,
            round.dialogueSentences,
            { mode: "silent", states: {} },
            true,
            {
              learnedLessonWords: round.learnedLessonWords,
              totalLessonWords: round.totalLessonWords,
              knownWordKeys: round.knownWordKeys,
              batchWordKeys: round.batchWordKeys,
              knownWordIds: round.knownWordIds,
              batchWordIds: round.batchWordIds,
              sentenceWordLinks: round.sentenceWordLinks,
              lessonOrderById: round.lessonOrderById,
              fallbackDialogueSentences: round.fallbackDialogueSentences,
              sentencePracticeStates: round.sentencePracticeStates,
              anchorSentenceId: round.anchorSentenceId,
              knownDistractorWords: round.knownDistractorWords,
            },
            round.refresherWordIds
          );

          const dialogueStep = steps.find(isDialogueLessonStep);
          if (dialogueStep) {
            expect(dialogueStep.sentence.id).not.toBe("s_u06_30303a16ba");
            expect(dialogueStep.sentence.sentenceKind).toBe("conversation");

            // Every core token of the chosen sentence MUST be in round.knownWordIds
            const links = round.sentenceWordLinks[dialogueStep.sentence.id] ?? [];
            const knownSet = new Set(round.knownWordIds);
            expect(evaluateSentenceCoreKnowledge(links, knownSet).allCoreKnown).toBe(true);

            // Every option MUST be <= 10 words and within +/-3 words of target (no Tier 4)
            const targetWc = countRawSpokenWords(dialogueStep.sentence);
            expect(targetWc).toBeLessThanOrEqual(MAX_DIALOGUE_WORDS);
            for (const opt of dialogueStep.options) {
              const optSent = sentenceById.get(opt.wordId);
              expect(optSent).toBeDefined();
              const optWc = countRawSpokenWords(optSent!);
              expect(optWc).toBeLessThanOrEqual(MAX_DIALOGUE_WORDS);
              expect(Math.abs(optWc - targetWc)).toBeLessThanOrEqual(MAX_DISTRACTOR_WORD_DELTA);
            }
          }
        }

        // Complete all words of this lesson with repetitions = 2 before moving to next lesson
        for (const wid of lessonWordIds) {
          db.insert(schema.srsCards)
            .values({
              itemId: wid,
              itemType: "word",
              status: "review",
              repetitions: 2,
              correctStreak: 2,
              lapses: 0,
              intervalDays: 4,
              nextReviewAt: 0,
              meaningQualified: 1,
            })
            .onConflictDoUpdate({
              target: schema.srsCards.itemId,
              set: { repetitions: 2, meaningQualified: 1 },
            })
            .run();
        }
      }
    } finally {
      sqlDb.close();
    }
  });

  test("Phase 2 invariants: lesson_06_bayto title, valid 3-7 build_chunks_json, and Round 1 anchor unlock on the first chapter", async () => {
    const { db, sqlDb } = await openReadOnlyBundledDb();
    try {
      const lessonRepo = new LessonRepository(db);
      const bayto = lessonRepo.getById("lesson_06_bayto");
      expect(bayto?.titleNl).toBe("Een huis bouwen");

      const allSentences = db.select().from(schema.sentences).all();
      const chunked = allSentences.filter((s) => Boolean(s.buildChunksJson));
      expect(chunked.length).toBeGreaterThanOrEqual(120);
      for (const s of chunked) {
        const parsed = JSON.parse(s.buildChunksJson!) as { serto: string; latin: string }[];
        expect(parsed.length).toBeGreaterThanOrEqual(3);
        expect(parsed.length).toBeLessThanOrEqual(7);
        for (const c of parsed) {
          expect(c.serto.length).toBeGreaterThan(0);
          expect(c.latin.length).toBeGreaterThan(0);
          expect(/[.,?!:;،؟؛]$/.test(c.latin)).toBe(false);
        }
      }

      // Fresh learner on Round 1 of the first chapter unlocks an anchor sentence with D2 immediately
      const round1 = lessonRepo.getRoundData(FIRST_RENEWED_CHAPTER_ID, 4);
      expect(round1).not.toBeNull();
      expect(round1!.anchorSentenceId).not.toBeNull();
      const steps = buildLessonSteps(
        round1!.batchWords,
        round1!.distractorPool,
        round1!.dialogueSentences,
        { mode: "silent", states: {} },
        true,
        {
          learnedLessonWords: round1!.learnedLessonWords,
          totalLessonWords: round1!.totalLessonWords,
          knownWordKeys: round1!.knownWordKeys,
          batchWordKeys: round1!.batchWordKeys,
          knownWordIds: round1!.knownWordIds,
          batchWordIds: round1!.batchWordIds,
          sentenceWordLinks: round1!.sentenceWordLinks,
          lessonOrderById: round1!.lessonOrderById,
          fallbackDialogueSentences: round1!.fallbackDialogueSentences,
          sentencePracticeStates: round1!.sentencePracticeStates,
          anchorSentenceId: round1!.anchorSentenceId,
          knownDistractorWords: round1!.knownDistractorWords,
        },
        round1!.refresherWordIds
      );
      expect(steps.some((s) => s.type === "sentence_build")).toBe(true);
    } finally {
      sqlDb.close();
    }
  });
});

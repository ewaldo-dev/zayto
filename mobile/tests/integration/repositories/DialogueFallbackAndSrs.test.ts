import { AnalyticsRepository } from "../../../src/core/db/repositories/AnalyticsRepository";
import { LessonRepository } from "../../../src/core/db/repositories/LessonRepository";
import {
  lessonWords,
  lessons,
  sentencePractice,
  sentences,
  sentenceWords,
  srsCards,
  words,
} from "../../../src/db/schema";
import { selectComprehensibleDialogueWithSource } from "../../../src/engine/dialogueSelector";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";

function seedLesson(
  db: Awaited<ReturnType<typeof createTestDrizzleDb>>["db"],
  id: string,
  orderIndex: number
) {
  db.insert(lessons)
    .values({
      id,
      slug: id,
      titleNl: `Les ${orderIndex}`,
      titleSuraytLat: `Lesson ${orderIndex}`,
      titleSuraytSerto: "ܗܶܪܓܳܐ",
      locationTheme: "stad",
      orderIndex,
      coursePart: 2,
      sourceSection: `1.${orderIndex}`,
      descriptionNl: "Testles",
    })
    .run();
}

function seedWord(
  db: Awaited<ReturnType<typeof createTestDrizzleDb>>["db"],
  id: string,
  lessonId: string,
  suraytLat: string,
  orderIndex = 1,
  priorityTier = 1
) {
  db.insert(words)
    .values({
      id,
      lessonId,
      suraytLat,
      suraytLatSearch: suraytLat.toLowerCase(),
      suraytSerto: "ܫܠܳܡܐ",
      suraytSertoUnvocalized: "ܫܠܡܐ",
      partOfSpeech: "noun",
      translationNl: `NL ${suraytLat}`,
      translationEn: "",
      translationDe: "",
      category: "alledaags",
      priorityTier,
    })
    .run();
  db.insert(lessonWords).values({ lessonId, wordId: id, orderIndex }).run();
}

function seedSentence(
  db: Awaited<ReturnType<typeof createTestDrizzleDb>>["db"],
  id: string,
  lessonId: string,
  suraytLat: string,
  translationNl: string,
  tokens: string[]
) {
  db.insert(sentences)
    .values({
      id,
      lessonId,
      sourceSection: "1.3.1",
      suraytLat,
      suraytSerto: "ܫܠܳܡܐ",
      suraytSertoUnvocalized: "ܫܠܡܐ",
      translationNl,
      translationEn: "",
      translationDe: "",
      category: "dialoog",
      audioUrl: `https://textbook.surayt.com/files/${id}.mp3`,
      audioVerified: 1,
      wordTokensJson: JSON.stringify(tokens),
      sentenceKind: "conversation",
      audioBytes: 38_000,
    })
    .run();
}

describe("Dialogue fallback, order/repetition gating, and sentence SRS isolation", () => {
  it("enforces order_index <= current, repetitions >= 2 for prior lessons, excludes tier 3, and isolates sentence SRS", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      seedLesson(db, "lesson_03_slomo", 1);
      seedLesson(db, "lesson_06_bayto", 4);
      seedLesson(db, "lesson_06b_wonen", 11);
      seedLesson(db, "lesson_01_olafbeth-1", 98);

      seedWord(db, "w_slomo", "lesson_03_slomo", "šlomo", 1, 1);
      seedWord(db, "w_tawdi", "lesson_03_slomo", "tawdi", 2, 1);
      seedWord(db, "w_bayto", "lesson_06_bayto", "bayto", 1, 1);
      seedWord(db, "w_karyo", "lesson_06_bayto", "karyo(m.ev.)", 2, 2);
      seedWord(db, "w_unseen", "lesson_06_bayto", "šafëc", 3, 2);
      // Future lesson word + Alphabet tier-3 word MUST NOT leak into Lesson 6
      seedWord(db, "w_future_arsitakt", "lesson_06b_wonen", "aršitakt", 1, 2);
      seedWord(db, "w_alpha_plan", "lesson_01_olafbeth-1", "plan", 1, 3);

      db.insert(srsCards)
        .values([
          // Prior lesson word with repetitions >= 2 -> eligible
          {
            itemId: "w_slomo",
            itemType: "word",
            status: "review",
            repetitions: 2,
            lapses: 0,
            correctStreak: 2,
            intervalDays: 4,
            nextReviewAt: 0,
            meaningQualified: 1,
          },
          // Prior lesson word with only repetitions = 1 -> NOT yet eligible for earlier-lesson gate
          {
            itemId: "w_tawdi",
            itemType: "word",
            status: "learning",
            repetitions: 1,
            lapses: 0,
            correctStreak: 1,
            intervalDays: 1,
            nextReviewAt: 0,
            meaningQualified: 1,
          },
          // Future lesson word (ord=11 > 4) -> MUST NOT leak into Lesson 6
          {
            itemId: "w_future_arsitakt",
            itemType: "word",
            status: "review",
            repetitions: 3,
            lapses: 0,
            correctStreak: 3,
            intervalDays: 10,
            nextReviewAt: 0,
            meaningQualified: 1,
          },
          // Alphabet tier-3 word -> MUST NOT leak
          {
            itemId: "w_alpha_plan",
            itemType: "word",
            status: "review",
            repetitions: 3,
            lapses: 0,
            correctStreak: 3,
            intervalDays: 10,
            nextReviewAt: 0,
            meaningQualified: 1,
          },
          // Partial quitter: 0 repetitions -> MUST NOT count as learned
          {
            itemId: "w_unseen",
            itemType: "word",
            status: "new",
            repetitions: 0,
            lapses: 0,
            correctStreak: 0,
            intervalDays: 0,
            nextReviewAt: 0,
          },
        ])
        .run();

      seedSentence(db, "s_prior_1", "lesson_03_slomo", "Šlomo, bayto!", "Hallo, huis!", [
        "slomo",
        "bayto",
      ]);
      seedSentence(
        db,
        "s_own_hard",
        "lesson_06_bayto",
        "Markawwe u rëcyonaṯṯe cal tëcmiro.",
        "Zij besloten over de bouw.",
        ["markawwe", "recyonatte", "cal", "tecmiro"]
      );

      db.insert(sentenceWords)
        .values([
          { sentenceId: "s_prior_1", tokenNorm: "slomo", wordId: "w_slomo", isCore: 1 },
          { sentenceId: "s_prior_1", tokenNorm: "bayto", wordId: "w_bayto", isCore: 1 },
          { sentenceId: "s_own_hard", tokenNorm: "markawwe", wordId: null, isCore: 1 },
          { sentenceId: "s_own_hard", tokenNorm: "tecmiro", wordId: null, isCore: 1 },
        ])
        .run();

      const lessonRepo = new LessonRepository(db as any);
      const analyticsRepo = new AnalyticsRepository(db as any);

      const beforeVocab = analyticsRepo.getVocabularyBreakdown();
      const beforeDue = analyticsRepo.getDueReviewQueue(20);
      const beforeStruggles = analyticsRepo.getStruggleWords(20);

      db.insert(srsCards)
        .values([
          {
            itemId: "s_prior_1",
            itemType: "sentence",
            status: "learning",
            repetitions: 1,
            lapses: 0,
            correctStreak: 1,
            intervalDays: 1,
            totalReviews: 1,
            totalCorrect: 1,
            nextReviewAt: 0,
          },
          {
            itemId: "s_sentence_retired",
            itemType: "sentence",
            status: "review",
            repetitions: 3,
            lapses: 1,
            correctStreak: 3,
            intervalDays: 10,
            totalReviews: 4,
            totalCorrect: 3,
            nextReviewAt: 0,
          },
        ])
        .run();
      db.insert(sentencePractice).values({ sentenceId: "s_prior_1", correctStreak: 1 }).run();

      expect(analyticsRepo.getVocabularyBreakdown()).toEqual(beforeVocab);
      expect(analyticsRepo.getDueReviewQueue(20)).toEqual(beforeDue);
      expect(analyticsRepo.getStruggleWords(20)).toEqual(beforeStruggles);

      const round = lessonRepo.getRoundData("lesson_06_bayto", 2);
      expect(round).not.toBeNull();
      expect(round!.knownWordIds).toContain("w_slomo");
      expect(round!.knownWordIds).toContain("w_bayto");
      expect(round!.knownWordIds).not.toContain("w_tawdi"); // prior lesson with repetitions < 2
      expect(round!.knownWordIds).not.toContain("w_future_arsitakt"); // order_index > 4
      expect(round!.knownWordIds).not.toContain("w_alpha_plan"); // priority_tier = 3
      expect(round!.knownWordKeys).not.toContain("ev"); // stripped from karyo(m.ev.)
      expect(round!.knownWordKeys).toContain("karyo");
      expect(round!.fallbackDialogueSentences.map((s) => s.id)).toContain("s_prior_1");

      const firstPick = selectComprehensibleDialogueWithSource(
        round!.dialogueSentences,
        round!.knownWordKeys,
        {
          knownWordIds: round!.knownWordIds,
          batchWordIds: round!.batchWordIds,
          batchWordKeys: round!.batchWordKeys,
          sentenceWordLinks: round!.sentenceWordLinks,
          fallbackCandidates: round!.fallbackDialogueSentences,
          sentenceStates: round!.sentencePracticeStates,
        }
      );
      expect(firstPick?.isFallback).toBe(true);
      expect(firstPick?.sentence.id).toBe("s_prior_1");

      // After 2nd clean hit on s_prior_1, fallback must retire and return null
      db.update(sentencePractice).set({ correctStreak: 2 }).run();
      const roundAfterMastery = lessonRepo.getRoundData("lesson_06_bayto", 2);
      const secondPick = selectComprehensibleDialogueWithSource(
        roundAfterMastery!.dialogueSentences,
        roundAfterMastery!.knownWordKeys,
        {
          knownWordIds: roundAfterMastery!.knownWordIds,
          batchWordIds: roundAfterMastery!.batchWordIds,
          batchWordKeys: roundAfterMastery!.batchWordKeys,
          sentenceWordLinks: roundAfterMastery!.sentenceWordLinks,
          fallbackCandidates: roundAfterMastery!.fallbackDialogueSentences,
          sentenceStates: roundAfterMastery!.sentencePracticeStates,
        }
      );
      expect(secondPick).toBeNull();

      // getSentencePracticeStates handles > 1000 IDs cleanly without SQLite bind-parameter limits
      const manyIds = Array.from({ length: 1200 }, (_, i) => `s_bulk_${i}`);
      manyIds.push("s_prior_1");
      expect(lessonRepo.getSentencePracticeStates(manyIds)["s_prior_1"]?.correctStreak).toBe(2);
    } finally {
      sqlDb.close();
    }
  });
});

import { AnalyticsRepository } from "../../../src/core/db/repositories/AnalyticsRepository";
import { LessonRepository } from "../../../src/core/db/repositories/LessonRepository";
import { lessonWords, lessons, sentences, srsCards, words } from "../../../src/db/schema";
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
      cefrLevel: "A1",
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
  orderIndex = 1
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
      cefrLevel: "A1",
      category: "alledaags",
      priorityTier: 1,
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
      cefrLevel: "A1",
      category: "dialoog",
      audioUrl: `https://textbook.surayt.com/files/${id}.mp3`,
      audioVerified: 1,
      wordTokensJson: JSON.stringify(tokens),
      sentenceKind: "dialogue",
      audioBytes: 38_000,
    })
    .run();
}

describe("Dialogue fallback, cumulative vocab, and sentence SRS isolation", () => {
  it("tracks cumulative vocabulary across jumped lessons and isolates sentence SRS from analytics", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      seedLesson(db, "lesson_03_slomo", 1);
      seedLesson(db, "lesson_06_bayto", 4);
      seedLesson(db, "lesson_10_muklo", 3);

      // Learner learned šlomo and tawdi in Lesson 3, skipped Lesson 10, jumped to Lesson 6
      seedWord(db, "w_slomo", "lesson_03_slomo", "šlomo", 1);
      seedWord(db, "w_tawdi", "lesson_03_slomo", "tawdi", 2);
      seedWord(db, "w_bayto", "lesson_06_bayto", "bayto", 1);
      seedWord(db, "w_arco", "lesson_06_bayto", "arco", 2);
      seedWord(db, "w_unseen", "lesson_06_bayto", "šafëc", 3);

      db.insert(srsCards)
        .values([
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

      // Seed prior-lesson sentence (matchable via Lesson 3 cumulative vocab)
      seedSentence(
        db,
        "s_prior_1",
        "lesson_03_slomo",
        "Šlomo, tawdi ġalabe.",
        "Hallo, heel erg bedankt.",
        ["slomo", "tawdi", "galabe"]
      );
      // Seed Lesson 6 sentence that has ZERO overlap with known words
      seedSentence(
        db,
        "s_own_hard",
        "lesson_06_bayto",
        "Markawwe u rëcyonaṯṯe cal tëcmiro.",
        "Zij besloten over de bouw.",
        ["markawwe", "recyonatte", "cal", "tecmiro"]
      );

      const lessonRepo = new LessonRepository(db as any);
      const analyticsRepo = new AnalyticsRepository(db as any);

      const beforeVocab = analyticsRepo.getVocabularyBreakdown();
      const beforeDue = analyticsRepo.getDueReviewQueue(20);
      const beforeStruggles = analyticsRepo.getStruggleWords(20);

      // Record sentence SRS rows (1 unmastered, 1 retired)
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

      // Analytics MUST stay 100% isolated from sentence SRS rows
      expect(analyticsRepo.getVocabularyBreakdown()).toEqual(beforeVocab);
      expect(analyticsRepo.getDueReviewQueue(20)).toEqual(beforeDue);
      expect(analyticsRepo.getStruggleWords(20)).toEqual(beforeStruggles);

      // Round data in Lesson 6 sees Lesson 3 words cumulatively + unmastered fallback
      const round = lessonRepo.getRoundData("lesson_06_bayto", 2);
      expect(round).not.toBeNull();
      expect(round!.knownWordKeys).toContain("slomo");
      expect(round!.knownWordKeys).toContain("tawdi");
      expect(round!.knownWordKeys).not.toContain("safec"); // unlearned word not in batch (batchSize=2)
      expect(round!.fallbackDialogueSentences.map((s) => s.id)).toContain("s_prior_1");

      const firstPick = selectComprehensibleDialogueWithSource(
        round!.dialogueSentences,
        round!.knownWordKeys,
        {
          batchWordKeys: round!.batchWordKeys,
          fallbackCandidates: round!.fallbackDialogueSentences,
          sentenceStates: round!.sentenceSrsStates,
        }
      );
      expect(firstPick?.isFallback).toBe(true);
      expect(firstPick?.sentence.id).toBe("s_prior_1");

      // After 2nd clean hit on s_prior_1, fallback must retire and return null
      db.update(srsCards)
        .set({ status: "review", repetitions: 2, correctStreak: 2, intervalDays: 4 })
        .run();
      const roundAfterMastery = lessonRepo.getRoundData("lesson_06_bayto", 2);
      const secondPick = selectComprehensibleDialogueWithSource(
        roundAfterMastery!.dialogueSentences,
        roundAfterMastery!.knownWordKeys,
        {
          batchWordKeys: roundAfterMastery!.batchWordKeys,
          fallbackCandidates: roundAfterMastery!.fallbackDialogueSentences,
          sentenceStates: roundAfterMastery!.sentenceSrsStates,
        }
      );
      expect(secondPick).toBeNull();
      // getSentenceSrsStates handles > 1000 IDs cleanly without SQLite bind-parameter limits
      const manyIds = Array.from({ length: 1200 }, (_, i) => `s_bulk_${i}`);
      manyIds.push("s_prior_1");
      expect(lessonRepo.getSentenceSrsStates(manyIds)["s_prior_1"]?.correctStreak).toBe(2);
    } finally {
      sqlDb.close();
    }
  });
});

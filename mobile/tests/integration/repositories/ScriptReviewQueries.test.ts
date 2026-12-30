import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { reconcileRegistry, writePillarsFromLogs } from "../../setup/srsFixtures";
import {
  AnalyticsRepository,
  ExamRepository,
  StudyContentRepository,
} from "../../../src/core/db/repositories";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";
import {
  alphabetLetters,
  alphabetVowels,
  srsCards,
  srsReviewLogs,
  words,
} from "../../../src/db/schema";
import {
  resolveDevExperienceConfig,
  computeProfileFingerprint,
} from "../../../src/dev/devConfigResolver";
import { resolveScriptPhaseSummary } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../../../src/features/alphabet/engine/scriptExamEngine";
import { resolveLearningProgress } from "../../../src/engine/learningProgress";

const NOW = 1_800_000_000_000;

function seedAlphabet(db: any) {
  for (let order = 1; order <= 5; order += 1) {
    db.insert(alphabetLetters)
      .values({
        id: `letter_${order}`,
        orderSyriac: order,
        orderLatin: order,
        nameLat: `Letter ${order}`,
        latinChar: `c${order}`,
        latinUpper: `C${order}`,
        phoneticValue: `c${order}`,
        sertoIsolated: "ܐ",
        isVariant: order === 3 ? 1 : 0,
        audioUrl: `audio_${order}.mp3`,
        audioKind: "letter_name",
      })
      .run();
  }
  db.insert(alphabetVowels)
    .values([
      {
        id: "vowel_1",
        orderIndex: 1,
        system: "surayt",
        nameLat: "Ftoho",
        latinValue: "a",
        symbolSerto: "ܰ",
      },
      {
        id: "vowel_classical_1",
        orderIndex: 2,
        system: "classical",
        nameLat: "Ptoho",
        latinValue: "a",
        symbolSerto: "ܰ",
      },
    ])
    .run();
}

function insertCard(
  db: any,
  itemId: string,
  itemType: "letter" | "vowel",
  overrides: Record<string, unknown> = {}
) {
  db.insert(srsCards)
    .values({
      itemId,
      itemType,
      status: "review",
      repetitions: 2,
      nextReviewAt: NOW - 1000,
      ...overrides,
    })
    .run();
}

describe("script review due queries", () => {
  test("excludes archived cards before limit and puts the fastest forgotten item first", async () => {
    const { db } = await createTestDrizzleDb();
    seedAlphabet(db);

    insertCard(db, "letter_2", "letter", { stability: 10, nextReviewAt: NOW - 4000 });
    insertCard(db, "letter_3", "letter", { stability: 1, lapses: 2, nextReviewAt: NOW - 3000 });
    insertCard(db, "vowel_1", "vowel", { stability: 2, lapses: 1, nextReviewAt: NOW - 2000 });
    insertCard(db, "letter_missing", "letter", { lapses: 9, nextReviewAt: NOW - 9000 });
    insertCard(db, "vowel_classical_1", "vowel", { lapses: 3, nextReviewAt: NOW - 8000 });
    insertCard(db, "letter_4", "letter", {
      status: "new",
      nextReviewAt: NOW - 9000,
    });
    insertCard(db, "letter_5", "letter", { nextReviewAt: NOW + 5000 });
    db.insert(srsReviewLogs)
      .values([
        {
          itemId: "letter_3",
          skillPillar: "serto_reading",
          rating: 4,
          isCorrect: 1,
          responseTimeMs: 1200,
          reviewedAt: NOW - 500_000,
        },
        {
          itemId: "letter_3",
          skillPillar: "serto_reading",
          rating: 1,
          isCorrect: 0,
          responseTimeMs: 2500,
          reviewedAt: NOW - 1000,
        },
        {
          itemId: "vowel_1",
          skillPillar: "serto_reading",
          rating: 1,
          isCorrect: 0,
          responseTimeMs: 2500,
          reviewedAt: NOW - 50_000,
        },
      ])
      .run();
    writePillarsFromLogs(db);
    reconcileRegistry(db);

    const repo = new AnalyticsRepository(db as any);
    const queue = repo.getDueScriptReviewQueue(2, NOW, true);
    expect(queue.map((card) => card.itemId)).toEqual(["letter_3", "vowel_1"]);
    expect(queue[0].itemKind).toBe("variant");
    // The later mistake withdraws the pillar.
    expect(queue[0].passedPillars).toEqual([]);
    expect(queue[0].letter?.id).toBe("letter_3");
    expect(queue[1].itemKind).toBe("vowel");
    expect(queue[1].vowel?.id).toBe("vowel_1");
    expect(repo.getDueScriptReviewCount(NOW, true)).toBe(3);
  });

  test("returns no script due cards when the shortcut guard is disabled", async () => {
    const { db } = await createTestDrizzleDb();
    seedAlphabet(db);
    insertCard(db, "letter_2", "letter");
    const repo = new AnalyticsRepository(db as any);
    expect(repo.getDueScriptReviewQueue(2, NOW, false)).toEqual([]);
    expect(repo.getDueScriptReviewCount(NOW, false)).toBe(0);
  });

  test("getStruggleWords matches getStruggleReviewCards qualification filters", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(words)
      .values([
        {
          id: "w_qualified",
          suraytLat: "bayto",
          suraytLatSearch: "bayto",
          suraytSerto: "ܒܰܝܬܐ",
          suraytSertoUnvocalized: "ܒܝܬܐ",
          partOfSpeech: "noun",
          translationNl: "huis",
          translationEn: "house",
          translationDe: "Haus",
        },
        {
          id: "w_unqualified",
          suraytLat: "mayo",
          suraytLatSearch: "mayo",
          suraytSerto: "ܡܰܝܐ",
          suraytSertoUnvocalized: "ܡܝܐ",
          partOfSpeech: "noun",
          translationNl: "water",
          translationEn: "water",
          translationDe: "Wasser",
        },
      ])
      .run();
    db.insert(srsCards)
      .values([
        {
          itemId: "w_qualified",
          itemType: "word",
          status: "learning",
          repetitions: 1,
          lapses: 1,
          totalReviews: 2,
          totalCorrect: 1,
          meaningQualified: 1,
          nextReviewAt: NOW,
        },
        {
          itemId: "w_unqualified",
          itemType: "word",
          status: "learning",
          repetitions: 0,
          lapses: 1,
          totalReviews: 1,
          totalCorrect: 0,
          meaningQualified: 0,
          nextReviewAt: NOW,
        },
      ])
      .run();

    const repo = new AnalyticsRepository(db as any);
    expect(repo.getStruggleWords(10).map((w) => w.id)).toEqual(["w_qualified"]);
    expect(repo.countStruggleWords(10)).toBe(1);
    expect(repo.countStruggleWords(0)).toBe(0);
    expect(repo.getStruggleReviewCards(10).map((c) => c.word.id)).toEqual(["w_qualified"]);
  });
});

describe("shortcut placement route regressions", () => {
  test("22/24 evaluates to 92% and does not make script cards mastered or auto-due", async () => {
    const { db } = await createTestDrizzleDb();
    seedAlphabet(db);
    const devRepo = new DevSeedRepository(db as any);
    const profile = resolveDevExperienceConfig(
      { enabled: true, preset: "phase_1_done", scriptPhase: "skip" },
      {}
    );
    devRepo.applyProfile(profile, computeProfileFingerprint(profile), new Date(NOW));

    const studyRepo = new StudyContentRepository(db as any);
    const examRepo = new ExamRepository(db as any);
    const analyticsRepo = new AnalyticsRepository(db as any);
    const skipped = studyRepo.isScriptPhaseSkipped();
    const summary = resolveScriptPhaseSummary(
      studyRepo.getScriptLessonProgress(),
      skipped,
      examRepo.getResult(SCRIPT_PHASE_EXAM_KEY)
    );
    expect(summary.isSkipped).toBe(true);
    expect(summary.isPhaseFullyPassed).toBe(true);
    expect(summary.phaseExamBestScore).toBe(92);
    expect(analyticsRepo.getScriptMasteryBreakdown().masteredTotal).toBe(0);
    expect(analyticsRepo.getScriptMasteryBreakdown().learnedTotal).toBeGreaterThan(0);
    expect(analyticsRepo.getDueScriptReviewCount(Date.now(), false)).toBe(0);

    const progress = resolveLearningProgress([], examRepo.getAllResults(), [], NOW, summary);
    expect(progress.isScriptGateActive).toBe(false);
  });
});

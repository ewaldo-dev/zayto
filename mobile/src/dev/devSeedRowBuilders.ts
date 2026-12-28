import { dailyActivity, examResults, SkillPillar, srsCards, srsReviewLogs } from "../db/schema";
import { isScriptVariantLetter, ScriptItemKind } from "../engine/scriptItemKind";
import { SCRIPT_LESSONS } from "../features/alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../features/alphabet/engine/scriptExamEngine";
import { ResolvedDevExperienceProfile } from "./devProfileTypes";

export const DAY_MS = 24 * 60 * 60 * 1000;
const MASTERED_PILLARS: SkillPillar[] = ["serto_reading", "listening", "vocabulary"];
const BASE_LETTER_MASTERED_PILLARS: SkillPillar[] = ["serto_reading", "listening"];
const SINGLE_CHANNEL_MASTERED_PILLARS: SkillPillar[] = ["serto_reading"];

export interface ScriptLetterMeta {
  id: string;
  orderSyriac: number;
  isVariant: number | null;
}

export interface ScriptVowelMeta {
  id: string;
  symbolSerto: string | null;
  latinValue: string | null;
}

function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDaysToDate(baseDate: Date, deltaDays: number): string {
  const copy = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  copy.setDate(copy.getDate() + deltaDays);
  return formatIsoDate(copy);
}

export function appendChapterWordRows(
  targetState: "in_progress" | "ready_for_exam" | "needs_remediation" | "passed" | "mastered",
  lessonId: string,
  lessonWordIds: string[],
  nowMs: number,
  cardRows: (typeof srsCards.$inferInsert)[],
  logRows: (typeof srsReviewLogs.$inferInsert)[],
  examRows: (typeof examResults.$inferInsert)[]
): boolean {
  if (targetState === "in_progress") {
    const learnedCount =
      lessonWordIds.length === 1
        ? 1
        : Math.max(1, Math.min(lessonWordIds.length - 1, Math.floor(lessonWordIds.length / 2)));
    for (const wordId of lessonWordIds.slice(0, learnedCount)) {
      cardRows.push({
        itemId: wordId,
        itemType: "word",
        status: "learning",
        easinessFactor: 2.5,
        stability: 1.5,
        difficulty: 5.0,
        intervalDays: 1,
        repetitions: 1,
        lapses: 0,
        correctStreak: 1,
        totalReviews: 1,
        totalCorrect: 1,
        avgResponseMs: 2400,
        lastReviewedAt: nowMs - DAY_MS,
        nextReviewAt: nowMs + DAY_MS,
      });
      logRows.push({
        itemId: wordId,
        skillPillar: "vocabulary",
        rating: 3,
        isCorrect: 1,
        responseTimeMs: 2400,
        reviewedAt: nowMs - DAY_MS,
      });
    }
    return false;
  }

  if (targetState === "ready_for_exam" || targetState === "needs_remediation") {
    for (const wordId of lessonWordIds) {
      cardRows.push({
        itemId: wordId,
        itemType: "word",
        status: "review",
        easinessFactor: 2.5,
        stability: 6.0,
        difficulty: 4.5,
        intervalDays: 6,
        repetitions: 2,
        lapses: 0,
        correctStreak: 2,
        totalReviews: 2,
        totalCorrect: 2,
        avgResponseMs: 2200,
        lastReviewedAt: nowMs - DAY_MS,
        nextReviewAt: nowMs + 6 * DAY_MS,
      });
      logRows.push({
        itemId: wordId,
        skillPillar: "vocabulary",
        rating: 3,
        isCorrect: 1,
        responseTimeMs: 2200,
        reviewedAt: nowMs - DAY_MS,
      });
    }
    if (targetState === "needs_remediation") {
      examRows.push({
        examKey: `chapter_${lessonId}`,
        examType: "chapter",
        passed: 0,
        bestScore: 65,
        attempts: 1,
        needsRemediation: 1,
        remediationWordIdsJson: JSON.stringify(lessonWordIds.slice(0, 5)),
        passedAt: null,
      });
    }
    return false;
  }

  if (targetState === "passed") {
    for (const wordId of lessonWordIds) {
      cardRows.push({
        itemId: wordId,
        itemType: "word",
        status: "review",
        easinessFactor: 2.6,
        stability: 10.0,
        difficulty: 4.0,
        intervalDays: 10,
        repetitions: 3,
        lapses: 0,
        correctStreak: 3,
        totalReviews: 3,
        totalCorrect: 3,
        avgResponseMs: 1900,
        lastReviewedAt: nowMs - 2 * DAY_MS,
        nextReviewAt: nowMs + 8 * DAY_MS,
      });
      logRows.push({
        itemId: wordId,
        skillPillar: "vocabulary",
        rating: 3,
        isCorrect: 1,
        responseTimeMs: 1900,
        reviewedAt: nowMs - 2 * DAY_MS,
      });
    }
    examRows.push({
      examKey: `chapter_${lessonId}`,
      examType: "chapter",
      passed: 1,
      bestScore: 92,
      attempts: 1,
      needsRemediation: 0,
      remediationWordIdsJson: "[]",
      passedAt: nowMs - DAY_MS,
    });
    return true;
  }

  // mastered
  for (const wordId of lessonWordIds) {
    cardRows.push({
      itemId: wordId,
      itemType: "word",
      status: "mastered",
      easinessFactor: 2.7,
      stability: 28.0,
      difficulty: 3.0,
      intervalDays: 28,
      repetitions: 5,
      lapses: 0,
      correctStreak: 5,
      totalReviews: 5,
      totalCorrect: 5,
      avgResponseMs: 1500,
      lastReviewedAt: nowMs - 3 * DAY_MS,
      nextReviewAt: nowMs + 25 * DAY_MS,
    });
    // Satisfy Multi-Channel Mastery Gate (>= 3 passed SkillPillar channels)
    for (const pillar of MASTERED_PILLARS) {
      logRows.push({
        itemId: wordId,
        skillPillar: pillar,
        rating: 4,
        isCorrect: 1,
        responseTimeMs: 1500,
        reviewedAt: nowMs - 3 * DAY_MS,
      });
    }
  }
  examRows.push({
    examKey: `chapter_${lessonId}`,
    examType: "chapter",
    passed: 1,
    bestScore: 96,
    attempts: 1,
    needsRemediation: 0,
    remediationWordIdsJson: "[]",
    passedAt: nowMs - 2 * DAY_MS,
  });
  return true;
}

export function appendScriptRowsFromTargets(
  profile: ResolvedDevExperienceProfile,
  allLetters: ScriptLetterMeta[],
  allSuraytVowels: ScriptVowelMeta[],
  nowMs: number,
  cardRows: (typeof srsCards.$inferInsert)[],
  logRows: (typeof srsReviewLogs.$inferInsert)[],
  examRows: (typeof examResults.$inferInsert)[]
): number {
  const { completedIds, skipped, examState, mastery } = profile.scriptPhase;
  const shouldSeedAllScriptItems = skipped || examState === "passed";
  const completedSet = new Set(completedIds);

  const targetLetterOrders = new Set<number>();
  let includeVowels = shouldSeedAllScriptItems;
  if (!shouldSeedAllScriptItems) {
    for (const def of SCRIPT_LESSONS) {
      if (!completedSet.has(def.id)) continue;
      for (const order of def.targetOrderSyriac) {
        targetLetterOrders.add(order);
      }
      if (def.mode === "vowels") {
        includeVowels = true;
      }
    }
  }

  const scriptTargets: {
    id: string;
    itemType: "letter" | "vowel";
    itemKind: ScriptItemKind;
  }[] = [];
  for (const letter of allLetters) {
    if (shouldSeedAllScriptItems || targetLetterOrders.has(letter.orderSyriac)) {
      scriptTargets.push({
        id: letter.id,
        itemType: "letter",
        itemKind: isScriptVariantLetter(letter) ? "variant" : "base_letter",
      });
    }
  }
  if (includeVowels) {
    for (const vowel of allSuraytVowels) {
      if (vowel.symbolSerto && vowel.latinValue) {
        scriptTargets.push({ id: vowel.id, itemType: "vowel", itemKind: "vowel" });
      }
    }
  }

  let seededScriptCardsCount = 0;
  if (mastery !== "none" && scriptTargets.length > 0) {
    scriptTargets.forEach((target, idx) => {
      seededScriptCardsCount += 1;
      const isWeakRemediationItem = examState === "needs_remediation" && idx < 5;

      if (isWeakRemediationItem) {
        cardRows.push({
          itemId: target.id,
          itemType: target.itemType,
          status: "learning",
          easinessFactor: 2.1,
          stability: 1.0,
          difficulty: 6.5,
          intervalDays: 1,
          repetitions: 1,
          lapses: 2,
          correctStreak: 0,
          totalReviews: 4,
          totalCorrect: 2,
          avgResponseMs: 3100,
          lastReviewedAt: nowMs - DAY_MS,
          nextReviewAt: nowMs - DAY_MS,
        });
        logRows.push(
          {
            itemId: target.id,
            skillPillar: "serto_reading",
            rating: 3,
            isCorrect: 1,
            responseTimeMs: 2600,
            reviewedAt: nowMs - 2 * DAY_MS,
          },
          {
            itemId: target.id,
            skillPillar: "serto_reading",
            rating: 1,
            isCorrect: 0,
            responseTimeMs: 3500,
            reviewedAt: nowMs - DAY_MS,
          }
        );
      } else if (mastery === "mastered") {
        cardRows.push({
          itemId: target.id,
          itemType: target.itemType,
          status: "mastered",
          easinessFactor: 2.7,
          stability: 24.0,
          difficulty: 3.0,
          intervalDays: 21,
          repetitions: 4,
          lapses: 0,
          correctStreak: 4,
          totalReviews: 4,
          totalCorrect: 4,
          avgResponseMs: 1400,
          lastReviewedAt: nowMs - 3 * DAY_MS,
          nextReviewAt: nowMs + 18 * DAY_MS,
        });
        const pillars =
          target.itemKind === "base_letter"
            ? BASE_LETTER_MASTERED_PILLARS
            : SINGLE_CHANNEL_MASTERED_PILLARS;
        for (const pillar of pillars) {
          logRows.push({
            itemId: target.id,
            skillPillar: pillar,
            rating: 4,
            isCorrect: 1,
            responseTimeMs: 1400,
            reviewedAt: nowMs - 3 * DAY_MS,
          });
        }
      } else if (mastery === "review") {
        cardRows.push({
          itemId: target.id,
          itemType: target.itemType,
          status: "review",
          easinessFactor: 2.6,
          stability: 8.0,
          difficulty: 4.0,
          intervalDays: 8,
          repetitions: 3,
          lapses: 0,
          correctStreak: 3,
          totalReviews: 3,
          totalCorrect: 3,
          avgResponseMs: 1800,
          lastReviewedAt: nowMs - 2 * DAY_MS,
          nextReviewAt: nowMs + 6 * DAY_MS,
        });
        logRows.push({
          itemId: target.id,
          skillPillar: "serto_reading",
          rating: 3,
          isCorrect: 1,
          responseTimeMs: 1800,
          reviewedAt: nowMs - 2 * DAY_MS,
        });
      } else {
        cardRows.push({
          itemId: target.id,
          itemType: target.itemType,
          status: "learning",
          easinessFactor: 2.5,
          stability: 1.5,
          difficulty: 5.0,
          intervalDays: 1,
          repetitions: 1,
          lapses: 0,
          correctStreak: 1,
          totalReviews: 1,
          totalCorrect: 1,
          avgResponseMs: 2200,
          lastReviewedAt: nowMs - DAY_MS,
          nextReviewAt: nowMs + DAY_MS,
        });
        logRows.push({
          itemId: target.id,
          skillPillar: "serto_reading",
          rating: 3,
          isCorrect: 1,
          responseTimeMs: 2200,
          reviewedAt: nowMs - DAY_MS,
        });
      }
    });
  }

  if (examState === "passed") {
    examRows.push({
      examKey: SCRIPT_PHASE_EXAM_KEY,
      examType: "script_phase",
      passed: 1,
      bestScore: mastery === "mastered" ? 96 : 92,
      attempts: 1,
      needsRemediation: 0,
      remediationWordIdsJson: "[]",
      passedAt: nowMs - DAY_MS,
    });
  } else if (examState === "needs_remediation") {
    const remediationIds = scriptTargets.slice(0, 5).map((t) => t.id);
    examRows.push({
      examKey: SCRIPT_PHASE_EXAM_KEY,
      examType: "script_phase",
      passed: 0,
      bestScore: 65,
      attempts: 1,
      needsRemediation: 1,
      remediationWordIdsJson: JSON.stringify(remediationIds),
      passedAt: null,
    });
  }

  return seededScriptCardsCount;
}

export function buildDailyActivityRows(
  profile: ResolvedDevExperienceProfile,
  nowDate: Date
): (typeof dailyActivity.$inferInsert)[] {
  const { totalXp, todayXp, streakDays } = profile;

  if (streakDays === 0) {
    if (totalXp === 0) return [];
    const remaining = totalXp;
    // Place historical XP 3 days ago so currentStreak stays 0
    return [
      {
        dateIso: addDaysToDate(nowDate, -3),
        studySeconds: Math.max(60, Math.round(remaining * 2)),
        reviewsCompleted: Math.max(1, Math.round(remaining / 8)),
        lessonsCompleted: 1,
        xpEarned: remaining,
      },
    ];
  }

  if (streakDays === 1) {
    const rows: (typeof dailyActivity.$inferInsert)[] = [];
    const remaining = Math.max(0, totalXp - todayXp);
    if (remaining > 0) {
      rows.push({
        dateIso: addDaysToDate(nowDate, -3),
        studySeconds: Math.max(60, Math.round(remaining * 2)),
        reviewsCompleted: Math.max(1, Math.round(remaining / 8)),
        lessonsCompleted: 1,
        xpEarned: remaining,
      });
    }
    if (todayXp > 0) {
      rows.push({
        dateIso: formatIsoDate(nowDate),
        studySeconds: Math.max(60, Math.round(todayXp * 2)),
        reviewsCompleted: Math.max(1, Math.round(todayXp / 8)),
        lessonsCompleted: 1,
        xpEarned: todayXp,
      });
    } else if (rows.length === 0) {
      // Edge case: streakDays === 1, todayXp === 0, totalXp === 0 -> keep yesterday row
      rows.push({
        dateIso: addDaysToDate(nowDate, -1),
        studySeconds: 60,
        reviewsCompleted: 1,
        lessonsCompleted: 0,
        xpEarned: 0,
      });
    }
    return rows;
  }

  // streakDays >= 2: when todayXp === 0, shift all streakDays rows to end yesterday
  // so today is NOT marked active in TrackerRepository / AnalyticsRepository.
  const endOffset = todayXp === 0 ? -1 : 0;
  const priorDays = todayXp === 0 ? streakDays : streakDays - 1;
  const remainingXp = Math.max(0, totalXp - todayXp);
  const basePerPriorDay = Math.floor(remainingXp / priorDays);
  const remainder = remainingXp - basePerPriorDay * priorDays;
  const rows: (typeof dailyActivity.$inferInsert)[] = [];

  for (let i = priorDays - 1; i >= 0; i--) {
    const offset = endOffset === -1 ? -(i + 1) : -(i + 1);
    const isEarliest = i === priorDays - 1;
    const xpForDay = basePerPriorDay + (isEarliest ? remainder : 0);
    rows.push({
      dateIso: addDaysToDate(nowDate, offset),
      studySeconds: Math.max(60, Math.round(xpForDay * 2)),
      reviewsCompleted: Math.max(1, Math.round(xpForDay / 8)),
      lessonsCompleted: 1,
      xpEarned: xpForDay,
    });
  }

  if (todayXp > 0) {
    rows.push({
      dateIso: formatIsoDate(nowDate),
      studySeconds: Math.max(60, Math.round(todayXp * 2)),
      reviewsCompleted: Math.max(1, Math.round(todayXp / 8)),
      lessonsCompleted: 1,
      xpEarned: todayXp,
    });
  }

  return rows;
}

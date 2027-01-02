import { asc, eq, inArray, like } from "drizzle-orm";
import { LEGAL_VERSION } from "../core/config/legalUrls";
import {
  BACKUP_RESTORE_ISSUE_META_KEY,
  BACKUP_SNAPSHOT_SIGNATURE_META_KEY,
  CLOUD_BACKUP_ENABLED_META_KEY,
  CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY,
  CLOUD_BACKUP_NOTICE_SEEN_META_KEY,
  LAST_MANUAL_EXPORT_AT_META_KEY,
  LINKED_PROGRESS_FILE_META_KEY,
  RESTORED_SNAPSHOT_AT_META_KEY,
  SAVE_OFFER_META_KEY,
  LAST_COURSE_ROUND_META_KEY,
  LEARNING_START_META_KEY,
  SKIPPED_CHECK_META_KEY,
  WELCOME_BACK_PENDING_META_KEY,
} from "../core/backup/progressBackupModel";
import { BaseRepository } from "../core/db/repositories/BaseRepository";
import {
  EXAM_LEVEL_OFFER_CLOSED_ROW,
  EXAM_LEVEL_OFFER_META_KEY,
} from "../core/db/repositories/ExamLevelOfferRepository";
import { REMINDER_META_KEY, ReminderState } from "../core/db/repositories/ReminderRepository";
import { STORE_REVIEW_META_KEY } from "../core/db/repositories/StoreReviewRepository";
import { STREAK_MOMENT_META_KEY } from "../core/db/repositories/StreakMomentRepository";
import { isMeaningQualifyingPillar } from "../core/db/repositories/wordQualification";
import { buildMergedOnboardingPreferencesJson } from "../core/preferences/onboardingPreferencesModel";
import {
  ONBOARDING_PREFS_META_KEY,
  USER_PREFERENCES_META_KEY,
} from "../core/preferences/userPreferencesModel";
import {
  alphabetLetters,
  alphabetVowels,
  appMeta,
  dailyActivity,
  examResults,
  examSessions,
  feedbackOutbox,
  lessons,
  lessonWords,
  sentencePractice,
  paradigmFormProgress,
  speakingProgress,
  srsCards,
  srsItemPillars,
  srsReviewLogs,
  studyMilestones,
  words,
} from "../db/schema";
import {
  classifyReviewLogs,
  rebuildItemPillars,
} from "../core/db/repositories/srsMaintenanceQueries";
import { phaseExamKey } from "../engine/learningPathMeta";
import { MAX_SAVE_OFFERS } from "../features/backup/model/saveOfferPolicy";
import { MAX_STORE_REVIEW_PROMPTS } from "../features/store-review/model/storeReviewPolicy";
import { DevApplyMode, DevScriptExamState, ResolvedDevExperienceProfile } from "./devProfileTypes";
import { SeededWordReviewMeta, shouldPreferWordMeta } from "./devReviewCandidates";
import { applyReviewDueSeeding, ReviewDueSeedingSummary } from "./devReviewDueSeeder";
import {
  appendChapterWordRows,
  appendScriptRowsFromTargets,
  buildDailyActivityRows,
  DAY_MS,
} from "./devSeedRowBuilders";
import { applyUnfinishedExamSeeding } from "./devExamSessionSeeder";
import { applySkippedCheckSeeding } from "./devSkippedCheckSeeder";
import { applySrsWordGroups } from "./devSrsWordGroupSeeder";

export const DEV_SEED_FINGERPRINT_KEY = "dev_seed_fingerprint";
const INSERT_CHUNK_SIZE = 40;
/** Learner progress in delete order; shared with the emulator seeder. */
export const USER_PROGRESS_TABLES = [
  srsReviewLogs,
  srsItemPillars,
  sentencePractice,
  srsCards,
  dailyActivity,
  examSessions,
  examResults,
  studyMilestones,
  speakingProgress,
  paradigmFormProgress,
  feedbackOutbox,
];
export const USER_META_PREFIXES_TO_CLEAR = ["reading_bookmark:", "reading_ex_progress:"];
export const USER_META_KEYS_TO_CLEAR = [
  ONBOARDING_PREFS_META_KEY,
  USER_PREFERENCES_META_KEY,
  "reading_preferences",
  "script_speaking_state_v1",
  "feedback_shake_enabled",
  "crash_reporting_enabled",
  STORE_REVIEW_META_KEY,
  CLOUD_BACKUP_ENABLED_META_KEY,
  CLOUD_BACKUP_NOTICE_SEEN_META_KEY,
  CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY,
  LAST_MANUAL_EXPORT_AT_META_KEY,
  LINKED_PROGRESS_FILE_META_KEY,
  SAVE_OFFER_META_KEY,
  WELCOME_BACK_PENDING_META_KEY,
  BACKUP_SNAPSHOT_SIGNATURE_META_KEY,
  BACKUP_RESTORE_ISSUE_META_KEY,
  RESTORED_SNAPSHOT_AT_META_KEY,
  REMINDER_META_KEY,
  EXAM_LEVEL_OFFER_META_KEY,
  SKIPPED_CHECK_META_KEY,
  LEARNING_START_META_KEY,
  LAST_COURSE_ROUND_META_KEY,
  STREAK_MOMENT_META_KEY,
];

/** Every question that may follow a session, as if the learner already answered it. */
const CLOSED_OFFER_ROWS: (typeof appMeta.$inferInsert)[] = [
  EXAM_LEVEL_OFFER_CLOSED_ROW,
  {
    key: REMINDER_META_KEY,
    value: JSON.stringify({
      preset: "off",
      offerCount: 1,
      lastOfferedAtMs: null,
      isOfferClosed: true,
    } satisfies ReminderState),
  },
  {
    key: SAVE_OFFER_META_KEY,
    value: JSON.stringify({ shownCount: MAX_SAVE_OFFERS, lastShownAtMs: null }),
  },
  // Without a time: a recent request would keep the streak screen away.
  {
    key: STORE_REVIEW_META_KEY,
    value: JSON.stringify({ promptCount: MAX_STORE_REVIEW_PROMPTS, lastPromptedAtMs: null }),
  },
];

export interface DevSeedApplySummary {
  applied: boolean;
  totalXp: number;
  todayXp: number;
  streakDays: number;
  scriptLessonsCompleted: number;
  scriptPhaseSkipped: boolean;
  scriptExamState: DevScriptExamState;
  seededScriptCardsCount: number;
  seededChaptersCount: number;
  passedChaptersCount: number;
  passedPhasesCount: number;
  seededCardsCount: number;
  reviewDue: ReviewDueSeedingSummary;
}

/**
 * Developer-only Drizzle ORM repository for startup experience seeding.
 * Lives under `src/dev/` so production bundles never include it and `core/db/repositories/`
 * stays 100% production code with zero upward imports.
 */
export class DevSeedRepository extends BaseRepository {
  public getStoredFingerprint(): string | null {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, DEV_SEED_FINGERPRINT_KEY))
      .get();
    return row?.value ?? null;
  }

  public shouldApplyProfile(fingerprint: string, applyMode: DevApplyMode): boolean {
    if (applyMode === "always") return true;
    return this.getStoredFingerprint() !== fingerprint;
  }

  public applyProfile(
    profile: ResolvedDevExperienceProfile,
    fingerprint: string,
    nowDate: Date = new Date()
  ): DevSeedApplySummary {
    if (typeof __DEV__ !== "undefined" && !__DEV__) {
      throw new Error("DevSeedRepository.applyProfile() may only run in __DEV__ mode.");
    }

    const nowMs = nowDate.getTime();
    let seededScriptCardsCount = 0;
    let seededChaptersCount = 0;
    let passedChaptersCount = 0;
    let uniqueCardsCount = 0;
    let reviewDueSummary: ReviewDueSeedingSummary = { dueWordCount: 0, struggleWordCount: 0 };

    // Synchronous transaction callback required by Drizzle expo-sqlite & sql.js drivers.
    this.db.transaction((tx) => {
      // 1. Clear user-progress tables only (static curriculum tables and one-time migration flags stay intact).
      for (const table of USER_PROGRESS_TABLES) tx.delete(table).run();
      tx.delete(appMeta).where(inArray(appMeta.key, USER_META_KEYS_TO_CLEAR)).run();
      for (const prefix of USER_META_PREFIXES_TO_CLEAR) {
        tx.delete(appMeta)
          .where(like(appMeta.key, `${prefix}%`))
          .run();
      }

      // 2. Batch script phase milestones
      const milestoneRows: (typeof studyMilestones.$inferInsert)[] = [];
      if (profile.scriptPhase.skipped) {
        milestoneRows.push({
          key: "script_phase_skipped",
          status: "completed",
          bestScore: 100,
          completedAt: nowMs,
        });
      }
      for (const scriptLessonId of profile.scriptPhase.completedIds) {
        milestoneRows.push({
          key: `script_lesson_${scriptLessonId}`,
          status: "completed",
          bestScore: 100,
          completedAt: nowMs,
        });
      }
      if (milestoneRows.length > 0) {
        tx.insert(studyMilestones).values(milestoneRows).run();
      }

      const cardRows: (typeof srsCards.$inferInsert)[] = [];
      const logRows: (typeof srsReviewLogs.$inferInsert)[] = [];
      const examRows: (typeof examResults.$inferInsert)[] = [];

      // 2b. Seed alphabet letter/vowel SRS cards and Fasetoets 1 only when needed
      const needsScriptRows =
        profile.scriptPhase.mastery !== "none" || profile.scriptPhase.examState !== "not_taken";
      if (needsScriptRows) {
        const allLetters = tx
          .select({
            id: alphabetLetters.id,
            orderSyriac: alphabetLetters.orderSyriac,
            isVariant: alphabetLetters.isVariant,
          })
          .from(alphabetLetters)
          .orderBy(asc(alphabetLetters.orderSyriac))
          .all();

        const allSuraytVowels = tx
          .select({
            id: alphabetVowels.id,
            symbolSerto: alphabetVowels.symbolSerto,
            latinValue: alphabetVowels.latinValue,
          })
          .from(alphabetVowels)
          .where(eq(alphabetVowels.system, "surayt"))
          .orderBy(asc(alphabetVowels.orderIndex))
          .all();

        seededScriptCardsCount = appendScriptRowsFromTargets(
          profile,
          allLetters,
          allSuraytVowels,
          nowMs,
          cardRows,
          logRows,
          examRows
        );
      }

      // 3. Seed chapter word SRS cards, review logs, and chapter exam results
      const targetChapterOrders = Object.entries(profile.chapters)
        .filter(([, state]) => state && state !== "upcoming")
        .map(([order]) => Number(order));
      const wordMetaById = new Map<string, SeededWordReviewMeta>();

      if (targetChapterOrders.length > 0) {
        const targetLessons = tx
          .select({ id: lessons.id, orderIndex: lessons.orderIndex })
          .from(lessons)
          .where(inArray(lessons.orderIndex, targetChapterOrders))
          .orderBy(asc(lessons.orderIndex), asc(lessons.id))
          .all();
        const targetLessonIds = targetLessons.map((l) => l.id);

        if (targetLessonIds.length > 0) {
          const lessonOrderById = new Map(
            targetLessons.map((lesson) => [lesson.id, lesson.orderIndex] as const)
          );

          const joinedRows = tx
            .select({
              id: lessonWords.wordId,
              lessonId: lessonWords.lessonId,
              orderIndex: lessonWords.orderIndex,
              priorityTier: words.priorityTier,
            })
            .from(lessonWords)
            .innerJoin(words, eq(words.id, lessonWords.wordId))
            .where(inArray(lessonWords.lessonId, targetLessonIds))
            .all();

          const chapterEntries: {
            id: string;
            lessonId: string;
            orderIndex: number;
            priorityTier: number;
          }[] =
            joinedRows.length > 0
              ? joinedRows.map((r) => ({
                  id: r.id,
                  lessonId: r.lessonId,
                  orderIndex: r.orderIndex ?? 1000,
                  priorityTier: r.priorityTier ?? 2,
                }))
              : tx
                  .select({
                    id: words.id,
                    lessonId: words.lessonId,
                    priorityTier: words.priorityTier,
                  })
                  .from(words)
                  .where(inArray(words.lessonId, targetLessonIds))
                  .all()
                  .filter((r): r is typeof r & { lessonId: string } => Boolean(r.lessonId))
                  .map((r) => ({
                    id: r.id,
                    lessonId: r.lessonId,
                    orderIndex: 1000,
                    priorityTier: r.priorityTier ?? 2,
                  }));

          const entriesByLesson = new Map<string, typeof chapterEntries>();
          for (const entry of chapterEntries) {
            const list = entriesByLesson.get(entry.lessonId) ?? [];
            list.push(entry);
            entriesByLesson.set(entry.lessonId, list);

            const meta: SeededWordReviewMeta = {
              lessonOrderIndex: lessonOrderById.get(entry.lessonId) ?? 1000,
              orderIndex: entry.orderIndex,
              priorityTier: entry.priorityTier,
            };
            const existing = wordMetaById.get(entry.id);
            if (!existing || shouldPreferWordMeta(meta, existing, profile.chapters)) {
              wordMetaById.set(entry.id, meta);
            }
          }

          for (const lesson of targetLessons) {
            const targetState = profile.chapters[lesson.orderIndex];
            if (!targetState || targetState === "upcoming") continue;
            const entries = entriesByLesson.get(lesson.id) ?? [];
            if (entries.length === 0) continue;

            // ADR-013 ordering: core priority_tier first, then lesson_words.order_index, then id.
            entries.sort(
              (a, b) =>
                a.priorityTier - b.priorityTier ||
                a.orderIndex - b.orderIndex ||
                a.id.localeCompare(b.id)
            );
            const lessonWordIds = entries.map((e) => e.id);
            seededChaptersCount += 1;
            if (
              appendChapterWordRows(
                targetState,
                lesson.id,
                lessonWordIds,
                nowMs,
                cardRows,
                logRows,
                examRows
              )
            ) {
              passedChaptersCount += 1;
            }
          }
        }
      }

      // 4. Seed phase exam results
      for (const phaseId of profile.passedPhaseExams) {
        examRows.push({
          examKey: phaseExamKey(phaseId),
          examType: "phase",
          passed: 1,
          bestScore: 90,
          attempts: 1,
          needsRemediation: 0,
          remediationWordIdsJson: "[]",
          passedAt: nowMs - DAY_MS,
        });
      }

      // Deduplicate canonical words shared across multiple seeded lessons (keep strongest progress)
      const qualifiedItemIds = new Set<string>();
      for (const log of logRows) {
        if (log.isCorrect === 1 && isMeaningQualifyingPillar(log.skillPillar)) {
          qualifiedItemIds.add(log.itemId);
        }
      }

      const dedupedCardsById = new Map<string, typeof srsCards.$inferInsert>();
      for (const card of cardRows) {
        const existing = dedupedCardsById.get(card.itemId);
        if (!existing || (card.repetitions ?? 0) > (existing.repetitions ?? 0)) {
          const meaningQualified =
            card.itemType === "word" &&
            (card.repetitions ?? 0) >= 1 &&
            qualifiedItemIds.has(card.itemId)
              ? 1
              : 0;
          dedupedCardsById.set(card.itemId, { ...card, meaningQualified });
        }
      }
      const uniqueCardRows = Array.from(dedupedCardsById.values());
      uniqueCardsCount = uniqueCardRows.length;

      const seedingInput = {
        cardRows: uniqueCardRows,
        logRows,
        wordMetaById,
        chapterStates: profile.chapters,
        nowMs,
      };
      reviewDueSummary = applyReviewDueSeeding({ ...seedingInput, reviewDue: profile.reviewDue });
      applySrsWordGroups({ ...seedingInput, groups: profile.srsWordGroups });

      for (let i = 0; i < uniqueCardRows.length; i += INSERT_CHUNK_SIZE) {
        tx.insert(srsCards)
          .values(uniqueCardRows.slice(i, i + INSERT_CHUNK_SIZE))
          .run();
      }
      for (let i = 0; i < logRows.length; i += INSERT_CHUNK_SIZE) {
        tx.insert(srsReviewLogs)
          .values(logRows.slice(i, i + INSERT_CHUNK_SIZE))
          .run();
      }
      for (let i = 0; i < examRows.length; i += INSERT_CHUNK_SIZE) {
        tx.insert(examResults)
          .values(examRows.slice(i, i + INSERT_CHUNK_SIZE))
          .run();
      }
      // Reads the skipped chapters from the exam results, so it runs after them.
      if (profile.skippedCheck) {
        applySkippedCheckSeeding(tx as never, profile.skippedCheck, nowMs);
      }
      if (profile.unfinishedExam) {
        applyUnfinishedExamSeeding(tx as never, profile.unfinishedExam, nowMs);
      }
      classifyReviewLogs(tx);
      rebuildItemPillars(tx);

      // 5. Seed daily_activity for exact totalXp, todayXp, and streakDays
      const activityRows = buildDailyActivityRows(profile, nowDate);
      for (let i = 0; i < activityRows.length; i += INSERT_CHUNK_SIZE) {
        tx.insert(dailyActivity)
          .values(activityRows.slice(i, i + INSERT_CHUNK_SIZE))
          .run();
      }

      const hasSeededProgress =
        profile.scriptPhase.skipped ||
        profile.scriptPhase.completedIds.length > 0 ||
        uniqueCardRows.length > 0 ||
        profile.totalXp > 0;
      if (hasSeededProgress || profile.onboardingCompleted) {
        const { valueJson } = buildMergedOnboardingPreferencesJson(undefined, {
          completed: true,
          learnerProfile: "beginner",
          legalAcceptedAt: nowDate.toISOString(),
          legalVersion: LEGAL_VERSION,
        });
        tx.insert(appMeta)
          .values({ key: ONBOARDING_PREFS_META_KEY, value: valueJson })
          .onConflictDoUpdate({ target: appMeta.key, set: { value: valueJson } })
          .run();

        if (profile.welcomeBackPending) {
          const welcomeBackMetaEntries: (typeof appMeta.$inferInsert)[] = [
            { key: WELCOME_BACK_PENDING_META_KEY, value: "1" },
            { key: CLOUD_BACKUP_NOTICE_SEEN_META_KEY, value: "1" },
            { key: CLOUD_BACKUP_ENABLED_META_KEY, value: "1" },
            { key: CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY, value: String(nowMs) },
          ];
          for (const entry of welcomeBackMetaEntries) {
            tx.insert(appMeta)
              .values(entry)
              .onConflictDoUpdate({ target: appMeta.key, set: { value: entry.value } })
              .run();
          }
        }
      }

      if (profile.offersClosed) {
        tx.insert(appMeta).values(CLOSED_OFFER_ROWS).run();
      }

      if (profile.reminder) {
        const { preset, offerCount = 0, lastOfferedDaysAgo, isOfferClosed } = profile.reminder;
        const state: ReminderState = {
          preset,
          offerCount,
          lastOfferedAtMs:
            lastOfferedDaysAgo === undefined ? null : nowMs - lastOfferedDaysAgo * DAY_MS,
          isOfferClosed: isOfferClosed ?? preset !== "off",
        };
        tx.insert(appMeta)
          .values({ key: REMINDER_META_KEY, value: JSON.stringify(state) })
          .onConflictDoUpdate({
            target: appMeta.key,
            set: { value: JSON.stringify(state) },
          })
          .run();
      }

      // 6. Persist fingerprint in app_meta
      tx.insert(appMeta)
        .values({ key: DEV_SEED_FINGERPRINT_KEY, value: fingerprint })
        .onConflictDoUpdate({ target: appMeta.key, set: { value: fingerprint } })
        .run();
    });

    return {
      applied: true,
      totalXp: profile.totalXp,
      todayXp: profile.todayXp,
      streakDays: profile.streakDays,
      scriptLessonsCompleted: profile.scriptPhase.completedIds.length,
      scriptPhaseSkipped: profile.scriptPhase.skipped,
      scriptExamState: profile.scriptPhase.examState,
      seededScriptCardsCount,
      seededChaptersCount,
      passedChaptersCount,
      passedPhasesCount: profile.passedPhaseExams.length,
      seededCardsCount: uniqueCardsCount,
      reviewDue: reviewDueSummary,
    };
  }
}

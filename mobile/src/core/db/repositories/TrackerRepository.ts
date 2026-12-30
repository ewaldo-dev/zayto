import { and, desc, eq, gt, inArray, lt, ne, or, SQL, sql } from "drizzle-orm";
import {
  alphabetLetters,
  dailyActivity,
  sentencePractice,
  SkillPillar,
  SrsAttemptType,
  SrsCardRow,
  srsCards,
  srsItemPillars,
  srsReviewLogs,
  SrsItemType,
} from "../../../db/schema";
import { getElapsedDays } from "../../../engine/srs";
import type { ReviewRating, SrsCalculationResult } from "../../../engine/srs";
import { isScriptVariantLetter, ScriptItemKind } from "../../../engine/scriptItemKind";
import { isSameLocalDay, toLocalIsoDate } from "../../utils/localDate";
import { BaseRepository, SuraytDrizzleDb } from "./BaseRepository";

type TrackerTx = Parameters<Parameters<SuraytDrizzleDb["transaction"]>[0]>[0];

const STREAK_BATCH_SIZE = 60;

/** Any XP, answered item, or finished lesson makes a day active for streaks and reminders. */
export const ACTIVE_DAY_WHERE = or(
  gt(dailyActivity.xpEarned, 0),
  gt(dailyActivity.reviewsCompleted, 0),
  gt(dailyActivity.lessonsCompleted, 0)
);

export interface TrackerAttemptInput {
  itemId: string;
  itemType?: SrsItemType;
  skillPillar: SkillPillar;
  rating: ReviewRating;
  isCorrect: boolean;
  isRetry?: boolean;
  isVoluntaryPractice?: boolean;
  responseTimeMs: number;
  nowMs: number;
  todayIso: string;
  xpEarned: number;
  studySeconds: number;
}

export interface TrackerCardDecision {
  nextState: SrsCalculationResult;
  meaningQualified: number;
}

export interface TrackerCardContext {
  /** The stored card, or a fresh default. */
  card: SrsCardRow;
  itemType: SrsItemType;
  /** Kind of a script item according to the content tables. */
  scriptItemKind?: ScriptItemKind;
  attemptType: Exclude<SrsAttemptType, "contextual_practice">;
  allowSameDayUpdate: boolean;
}

/** Pure card decision executed inside the repository transaction. */
export type ComputeNextCard = (context: TrackerCardContext) => TrackerCardDecision;

export interface TrackerBatchAttemptEntry {
  input: TrackerAttemptInput;
  computeNext: ComputeNextCard;
}

export interface TrackerDialogueAttemptInput {
  sentenceId: string | null;
  skillPillar: SkillPillar;
  isCorrect: boolean;
  responseTimeMs: number;
  rating: ReviewRating;
  /** Outcome that counts for the sentence, or null when this step does not decide it. */
  practiceIsCorrect: boolean | null;
  writeActivity: boolean;
  nowMs: number;
  todayIso: string;
  xpEarned: number;
  studySeconds: number;
}

export interface TrackerActivityInput {
  dateIso: string;
  studySeconds: number;
  reviewsCompleted: number;
  lessonsCompleted: number;
  xpEarned: number;
}

export interface TrackerStats {
  totalXp: number;
  todayXp: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDateIso: string | null;
}

function addDaysIso(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalIsoDate(dt);
}

function buildDefaultCard(itemId: string, itemType: SrsItemType): SrsCardRow {
  return {
    itemId,
    itemType,
    status: "new",
    easinessFactor: 2.5,
    stability: 0.0,
    difficulty: 5.0,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    correctStreak: 0,
    totalReviews: 0,
    totalCorrect: 0,
    avgResponseMs: 0,
    lastReviewedAt: null,
    nextReviewAt: 0,
    meaningQualified: 0,
    archivedAt: null,
  };
}

/**
 * Atomic persistence for learning activity: SRS card updates, review logs, daily XP,
 * and targeted streak/XP snapshots. Every write runs in a single synchronous transaction
 * so a failure never leaves a half-written attempt behind.
 */
export class TrackerRepository extends BaseRepository {
  /**
   * Applies one answered exercise: reads the card inside the transaction, lets the caller
   * compute the next state, then upserts the card and its pillars, logs the attempt and books
   * daily activity.
   */
  applyExerciseAttempt(
    input: TrackerAttemptInput,
    computeNext: ComputeNextCard
  ): TrackerCardDecision {
    return this.db.transaction((tx) => this.applySingleAttemptInTx(tx, input, computeNext));
  }

  /**
   * Applies multiple answered exercises sequentially inside a single transaction.
   * Processing sequentially ensures duplicate itemIds in the same batch (e.g. a vowel
   * tested multiple times in one exam) build on the updated card and log state.
   */
  applyExerciseAttemptsBatch(entries: readonly TrackerBatchAttemptEntry[]): TrackerCardDecision[] {
    if (!entries.length) return [];
    return this.db.transaction((tx) => {
      const letterIds = Array.from(
        new Set(
          entries
            .filter(({ input }) => input.itemType === "letter" || input.itemType === undefined)
            .map(({ input }) => input.itemId)
        )
      );
      const letterMetaById = new Map<string, { orderSyriac: number; isVariant: number }>();
      if (letterIds.length > 0) {
        const rows = tx
          .select({
            id: alphabetLetters.id,
            orderSyriac: alphabetLetters.orderSyriac,
            isVariant: alphabetLetters.isVariant,
          })
          .from(alphabetLetters)
          .where(inArray(alphabetLetters.id, letterIds))
          .all();
        for (const row of rows) {
          letterMetaById.set(row.id, { orderSyriac: row.orderSyriac, isVariant: row.isVariant });
        }
      }

      const decisions: TrackerCardDecision[] = [];
      for (const { input, computeNext } of entries) {
        decisions.push(this.applySingleAttemptInTx(tx, input, computeNext, letterMetaById));
      }
      return decisions;
    });
  }

  private resolveScriptItemKindInTx(
    tx: TrackerTx,
    itemId: string,
    resolvedItemType: SrsItemType,
    letterMetaById?: ReadonlyMap<string, { orderSyriac: number; isVariant: number }>
  ): ScriptItemKind | undefined {
    if (resolvedItemType === "vowel") return "vowel";
    if (resolvedItemType !== "letter") return undefined;
    const meta =
      letterMetaById?.get(itemId) ??
      tx
        .select({
          orderSyriac: alphabetLetters.orderSyriac,
          isVariant: alphabetLetters.isVariant,
        })
        .from(alphabetLetters)
        .where(eq(alphabetLetters.id, itemId))
        .get();
    if (!meta) return "base_letter";
    return isScriptVariantLetter(meta) ? "variant" : "base_letter";
  }

  private applySingleAttemptInTx(
    tx: TrackerTx,
    input: TrackerAttemptInput,
    computeNext: ComputeNextCard,
    letterMetaById?: ReadonlyMap<string, { orderSyriac: number; isVariant: number }>
  ): TrackerCardDecision {
    const existing = tx.select().from(srsCards).where(eq(srsCards.itemId, input.itemId)).get();

    const resolvedItemType: SrsItemType = existing?.itemType ?? input.itemType ?? "word";
    const currentCard = existing ?? buildDefaultCard(input.itemId, resolvedItemType);

    const { lastReviewedAt } = currentCard;
    // Only the first answer of a local day plans the next review.
    const isAnsweredToday = lastReviewedAt !== null && isSameLocalDay(lastReviewedAt, input.nowMs);
    const attemptType = input.isRetry ? "retry" : isAnsweredToday ? "extra_practice" : "scheduled";
    const decision = computeNext({
      card: currentCard,
      itemType: resolvedItemType,
      scriptItemKind: this.resolveScriptItemKindInTx(
        tx,
        input.itemId,
        resolvedItemType,
        letterMetaById
      ),
      attemptType,
      allowSameDayUpdate:
        attemptType === "extra_practice" &&
        Boolean(input.isVoluntaryPractice) &&
        !this.hasSameDayUpdate(tx, input),
    });

    tx.insert(srsCards)
      .values({
        itemId: input.itemId,
        itemType: currentCard.itemType,
        meaningQualified: decision.meaningQualified,
        ...decision.nextState,
      })
      .onConflictDoUpdate({
        target: srsCards.itemId,
        set: {
          meaningQualified: decision.meaningQualified,
          ...decision.nextState,
        },
      })
      .run();

    tx.insert(srsReviewLogs)
      .values({
        itemId: input.itemId,
        itemType: currentCard.itemType,
        attemptType,
        skillPillar: input.skillPillar,
        rating: input.rating,
        isCorrect: input.isCorrect ? 1 : 0,
        responseTimeMs: input.responseTimeMs,
        reviewedAt: input.nowMs,
        elapsedDays: lastReviewedAt === null ? null : getElapsedDays(currentCard, input.nowMs),
        stabilityBefore: currentCard.stability,
        stabilityAfter: decision.nextState.stability,
        difficultyBefore: currentCard.difficulty,
        difficultyAfter: decision.nextState.difficulty,
        intervalDaysBefore: currentCard.intervalDays,
        intervalDaysAfter: decision.nextState.intervalDays,
      })
      .run();
    this.updatePillars(tx, input, attemptType);

    this.upsertDailyActivity(tx, {
      dateIso: input.todayIso,
      studySeconds: input.studySeconds,
      reviewsCompleted: 1,
      lessonsCompleted: 0,
      xpEarned: input.xpEarned,
    });

    return decision;
  }

  /**
   * Applies one completed dialogue step (D1 listening or D2 sentence build) in a single
   * transaction: sentence practice, review log, and daily activity.
   */
  applyDialogueAttempt(input: TrackerDialogueAttemptInput): void {
    this.db.transaction((tx) => {
      if (input.sentenceId) {
        if (input.practiceIsCorrect !== null) {
          this.updateSentencePractice(tx, input.sentenceId, input.practiceIsCorrect, input.nowMs);
        }
        tx.insert(srsReviewLogs)
          .values({
            itemId: input.sentenceId,
            itemType: "sentence",
            attemptType: "contextual_practice",
            skillPillar: input.skillPillar,
            rating: input.rating,
            isCorrect: input.isCorrect ? 1 : 0,
            responseTimeMs: input.responseTimeMs,
            reviewedAt: input.nowMs,
          })
          .run();
      }

      if (input.writeActivity) {
        this.upsertDailyActivity(tx, {
          dateIso: input.todayIso,
          studySeconds: input.studySeconds,
          reviewsCompleted: 1,
          lessonsCompleted: 0,
          xpEarned: input.xpEarned,
        });
      }
    });
  }

  /** Books XP-only study activity (speaking practice, lesson completion). */
  applyDailyActivity(input: TrackerActivityInput): void {
    this.db.transaction((tx) => {
      this.upsertDailyActivity(tx, input);
    });
  }

  /** Full stats snapshot including the longest streak across all history. */
  getStatsSnapshot(todayIso: string): TrackerStats {
    const streaks = this.readStreaks(todayIso, true);
    return {
      totalXp: this.readTotalXp(),
      todayXp: this.readTodayXp(todayIso),
      currentStreak: streaks.currentStreak,
      longestStreak: streaks.longestStreak,
      lastActiveDateIso: streaks.lastActiveDateIso,
    };
  }

  /**
   * Cheap per-answer snapshot: stops scanning at the first gap after the active streak.
   * Longest streak is reported as the current streak so callers keep their stored maximum.
   */
  getQuickStats(todayIso: string): TrackerStats {
    const streaks = this.readStreaks(todayIso, false);
    return {
      totalXp: this.readTotalXp(),
      todayXp: this.readTodayXp(todayIso),
      currentStreak: streaks.currentStreak,
      longestStreak: streaks.currentStreak,
      lastActiveDateIso: streaks.lastActiveDateIso,
    };
  }

  private readTotalXp(): number {
    const row = this.db
      .select({ total: sql<number>`coalesce(sum(${dailyActivity.xpEarned}), 0)` })
      .from(dailyActivity)
      .get();
    return Number(row?.total ?? 0);
  }

  private readTodayXp(todayIso: string): number {
    const row = this.db
      .select({ xpEarned: dailyActivity.xpEarned })
      .from(dailyActivity)
      .where(eq(dailyActivity.dateIso, todayIso))
      .get();
    return row?.xpEarned ?? 0;
  }

  public countActiveLearningDays(): number {
    return this.countDays(ACTIVE_DAY_WHERE);
  }

  /** Counts distinct active days after the local day of `moment`; that day itself is excluded. */
  public countActiveLearningDaysAfter(moment: Date): number {
    return this.countDays(and(gt(dailyActivity.dateIso, toLocalIsoDate(moment)), ACTIVE_DAY_WHERE));
  }

  private countDays(where: SQL | undefined): number {
    const row = this.db
      .select({ count: sql<number>`count(*)` })
      .from(dailyActivity)
      .where(where)
      .get();
    return Number(row?.count ?? 0);
  }

  /**
   * The newest practice day may be tomorrow: after a trip west the local day starts over. Later
   * days only come from a wrong device clock and are skipped, or they would block the streak.
   */
  private readStreaks(
    todayIso: string,
    includeLongest: boolean
  ): { currentStreak: number; longestStreak: number; lastActiveDateIso: string | null } {
    const yesterdayIso = addDaysIso(todayIso, -1);

    let cursorIso = addDaysIso(todayIso, 2);
    let previousDate: string | null = null;
    let run = 0;
    let longestStreak = 0;
    let currentStreak = 0;
    let headConnected = false;
    let lastActiveDateIso: string | null = null;

    scan: for (;;) {
      const rows: { dateIso: string }[] = this.db
        .select({ dateIso: dailyActivity.dateIso })
        .from(dailyActivity)
        .where(and(ACTIVE_DAY_WHERE, lt(dailyActivity.dateIso, cursorIso)))
        .orderBy(desc(dailyActivity.dateIso))
        .limit(STREAK_BATCH_SIZE)
        .all();
      if (rows.length === 0) break;

      for (const row of rows) {
        if (previousDate === null) {
          lastActiveDateIso = row.dateIso;
          headConnected = row.dateIso >= yesterdayIso;
          if (headConnected) currentStreak = 1;
          run = 1;
        } else if (row.dateIso === addDaysIso(previousDate, -1)) {
          run += 1;
          if (headConnected) currentStreak += 1;
        } else {
          headConnected = false;
          run = 1;
        }

        if (run > longestStreak) longestStreak = run;
        previousDate = row.dateIso;

        if (!includeLongest && !headConnected) break scan;
      }

      if (rows.length < STREAK_BATCH_SIZE) break;
      cursorIso = rows[rows.length - 1].dateIso;
    }

    return { currentStreak, longestStreak, lastActiveDateIso };
  }

  /** Whether voluntary practice already moved the memory state of this item today. */
  private hasSameDayUpdate(tx: TrackerTx, input: TrackerAttemptInput): boolean {
    const latest = tx
      .select({ reviewedAt: srsReviewLogs.reviewedAt })
      .from(srsReviewLogs)
      .where(
        and(
          eq(srsReviewLogs.itemId, input.itemId),
          eq(srsReviewLogs.attemptType, "extra_practice"),
          ne(srsReviewLogs.stabilityBefore, srsReviewLogs.stabilityAfter)
        )
      )
      .orderBy(desc(srsReviewLogs.reviewedAt))
      .limit(1)
      .get();
    return latest !== undefined && isSameLocalDay(latest.reviewedAt, input.nowMs);
  }

  /**
   * A correct answer proves its pillar. Only a planned mistake is a lapse, after which every
   * pillar must be proven again.
   */
  private updatePillars(
    tx: TrackerTx,
    input: TrackerAttemptInput,
    attemptType: SrsAttemptType
  ): void {
    if (attemptType === "retry") return;
    if (!input.isCorrect) {
      if (attemptType !== "scheduled") return;
      tx.delete(srsItemPillars).where(eq(srsItemPillars.itemId, input.itemId)).run();
      return;
    }
    tx.insert(srsItemPillars)
      .values({
        itemId: input.itemId,
        skillPillar: input.skillPillar,
        passedAt: input.nowMs,
      })
      .onConflictDoUpdate({
        target: [srsItemPillars.itemId, srsItemPillars.skillPillar],
        set: { passedAt: input.nowMs },
      })
      .run();
  }

  private updateSentencePractice(
    tx: TrackerTx,
    sentenceId: string,
    isCorrect: boolean,
    nowMs: number
  ): void {
    tx.insert(sentencePractice)
      .values({
        sentenceId,
        correctStreak: isCorrect ? 1 : 0,
        lapses: isCorrect ? 0 : 1,
        lastPracticedAt: nowMs,
      })
      .onConflictDoUpdate({
        target: sentencePractice.sentenceId,
        set: {
          correctStreak: isCorrect ? sql`${sentencePractice.correctStreak} + 1` : 0,
          lapses: isCorrect ? sql`${sentencePractice.lapses}` : sql`${sentencePractice.lapses} + 1`,
          lastPracticedAt: nowMs,
        },
      })
      .run();
  }

  private upsertDailyActivity(tx: TrackerTx, input: TrackerActivityInput): void {
    tx.insert(dailyActivity)
      .values({
        dateIso: input.dateIso,
        studySeconds: input.studySeconds,
        reviewsCompleted: input.reviewsCompleted,
        lessonsCompleted: input.lessonsCompleted,
        xpEarned: input.xpEarned,
      })
      .onConflictDoUpdate({
        target: dailyActivity.dateIso,
        set: {
          studySeconds: sql`${dailyActivity.studySeconds} + ${input.studySeconds}`,
          reviewsCompleted: sql`${dailyActivity.reviewsCompleted} + ${input.reviewsCompleted}`,
          lessonsCompleted: sql`${dailyActivity.lessonsCompleted} + ${input.lessonsCompleted}`,
          xpEarned: sql`${dailyActivity.xpEarned} + ${input.xpEarned}`,
        },
      })
      .run();
  }
}

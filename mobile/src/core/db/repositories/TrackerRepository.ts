import { and, desc, eq, gt, inArray, lt, or, SQL, sql } from "drizzle-orm";
import {
  alphabetLetters,
  dailyActivity,
  SkillPillar,
  SrsCardRow,
  srsCards,
  srsReviewLogs,
  SrsItemType,
} from "../../../db/schema";
import type { ReviewRating, SrsCalculationResult } from "../../../engine/srs";
import { isScriptVariantLetter, ScriptItemKind } from "../../../engine/scriptItemKind";
import { BaseRepository, SuraytDrizzleDb } from "./BaseRepository";

type TrackerTx = Parameters<Parameters<SuraytDrizzleDb["transaction"]>[0]>[0];

const STREAK_BATCH_SIZE = 60;

const ACTIVE_DAY_WHERE = or(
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

/**
 * Pure card decision executed inside the repository transaction. It receives the stored
 * card (or a fresh default), the pillars passed so far, the resolved item type, and
 * for script items the DB-resolved kind (`base_letter`, `variant`, or `vowel`).
 */
export type ComputeNextCard = (
  card: SrsCardRow,
  passedPillars: readonly SkillPillar[],
  resolvedItemType: SrsItemType,
  resolvedScriptItemKind?: ScriptItemKind
) => TrackerCardDecision;

export interface TrackerBatchAttemptEntry {
  input: TrackerAttemptInput;
  computeNext: ComputeNextCard;
}

export interface TrackerDialogueAttemptInput {
  sentenceId: string | null;
  skillPillar: SkillPillar;
  isCorrect: boolean;
  responseTimeMs: number;
  cardRating: ReviewRating;
  logRating: ReviewRating;
  writeCard: boolean;
  writeLog: boolean;
  writeActivity: boolean;
  nowMs: number;
  todayIso: string;
  xpEarned: number;
  studySeconds: number;
}

export type ComputeNextDialogueCard = (card: SrsCardRow) => SrsCalculationResult;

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

export function toLocalIsoDate(date: Date): string {
  const yy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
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
   * compute the next state, then upserts the card, logs non-retry reviews and books daily activity.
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

    const passedPillars = this.getPassedPillars(tx, input.itemId);
    const resolvedScriptItemKind = this.resolveScriptItemKindInTx(
      tx,
      input.itemId,
      resolvedItemType,
      letterMetaById
    );
    const decision = computeNext(
      currentCard,
      passedPillars,
      resolvedItemType,
      resolvedScriptItemKind
    );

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

    if (!input.isRetry) {
      tx.insert(srsReviewLogs)
        .values({
          itemId: input.itemId,
          skillPillar: input.skillPillar,
          rating: input.rating,
          isCorrect: input.isCorrect ? 1 : 0,
          responseTimeMs: input.responseTimeMs,
          reviewedAt: input.nowMs,
        })
        .run();
    }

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
   * transaction: optional sentence card update, review log, and daily activity.
   */
  applyDialogueAttempt(
    input: TrackerDialogueAttemptInput,
    computeNext: ComputeNextDialogueCard
  ): void {
    this.db.transaction((tx) => {
      if (input.writeCard && input.sentenceId) {
        const existing = tx
          .select()
          .from(srsCards)
          .where(eq(srsCards.itemId, input.sentenceId))
          .get();
        const currentCard = existing ?? buildDefaultCard(input.sentenceId, "sentence");
        const nextState = computeNext(currentCard);

        tx.insert(srsCards)
          .values({
            itemId: input.sentenceId,
            itemType: "sentence",
            ...nextState,
          })
          .onConflictDoUpdate({
            target: srsCards.itemId,
            set: {
              itemType: "sentence",
              ...nextState,
            },
          })
          .run();
      }

      if (input.writeLog && input.sentenceId) {
        tx.insert(srsReviewLogs)
          .values({
            itemId: input.sentenceId,
            skillPillar: input.skillPillar,
            rating: input.logRating,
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

  private readStreaks(
    todayIso: string,
    includeLongest: boolean
  ): { currentStreak: number; longestStreak: number; lastActiveDateIso: string | null } {
    const yesterdayIso = addDaysIso(todayIso, -1);

    let cursorIso: string | null = null;
    let previousDate: string | null = null;
    let run = 0;
    let longestStreak = 0;
    let currentStreak = 0;
    let headConnected = false;
    let lastActiveDateIso: string | null = null;

    scan: for (;;) {
      const whereCond: SQL | undefined =
        cursorIso === null
          ? ACTIVE_DAY_WHERE
          : and(ACTIVE_DAY_WHERE, lt(dailyActivity.dateIso, cursorIso));
      const rows: { dateIso: string }[] = this.db
        .select({ dateIso: dailyActivity.dateIso })
        .from(dailyActivity)
        .where(whereCond)
        .orderBy(desc(dailyActivity.dateIso))
        .limit(STREAK_BATCH_SIZE)
        .all();
      if (rows.length === 0) break;

      for (const row of rows) {
        if (previousDate === null) {
          lastActiveDateIso = row.dateIso;
          headConnected = row.dateIso === todayIso || row.dateIso === yesterdayIso;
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

  private getPassedPillars(tx: TrackerTx, itemId: string): SkillPillar[] {
    const rows = tx
      .selectDistinct({ skillPillar: srsReviewLogs.skillPillar })
      .from(srsReviewLogs)
      .where(and(eq(srsReviewLogs.itemId, itemId), eq(srsReviewLogs.isCorrect, 1)))
      .all();
    return rows.map((r) => r.skillPillar);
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

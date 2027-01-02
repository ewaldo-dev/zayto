import { and, eq, inArray, sql } from "drizzle-orm";
import {
  alphabetLetters,
  dailyActivity,
  paradigmFormProgress,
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
import { isSameLocalDay } from "../../utils/localDate";
import { countActiveDays, queryStatsSnapshot, TrackerStats } from "./activityStatsQueries";
import { BaseRepository, SuraytDrizzleDb } from "./BaseRepository";

export type TrackerTx = Parameters<Parameters<SuraytDrizzleDb["transaction"]>[0]>[0];

export interface TrackerAttemptInput {
  itemId: string;
  itemType?: SrsItemType;
  skillPillar: SkillPillar;
  rating: ReviewRating;
  isCorrect: boolean;
  isRetry?: boolean;
  /** When false, a mistake is logged as `skipped_check` so it never enters MissedWordsRepository. */
  trackMissedWord?: boolean;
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
  attemptType: Exclude<SrsAttemptType, "contextual_practice" | "skipped_check">;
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

export interface TrackerParadigmFormOutcome {
  person: string;
  isCorrect: boolean;
}

export interface TrackerParadigmTurnInput {
  paradigmId: string;
  rating: Extract<ReviewRating, 1 | 2 | 3>;
  isCardCorrect: boolean;
  passedPillars: readonly SkillPillar[];
  formOutcomes: readonly TrackerParadigmFormOutcome[];
  responseTimeMs: number;
  nowMs: number;
  todayIso: string;
  xpEarned: number;
  studySeconds: number;
  isLessonCompletion: boolean;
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

    const logAttemptType: SrsAttemptType =
      input.trackMissedWord === false && !input.isRetry && !input.isCorrect
        ? "skipped_check"
        : attemptType;

    tx.insert(srsReviewLogs)
      .values({
        itemId: input.itemId,
        itemType: currentCard.itemType,
        attemptType: logAttemptType,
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
      reviewsCompleted: input.isCorrect ? 1 : 0,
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
          reviewsCompleted: input.isCorrect ? 1 : 0,
          lessonsCompleted: 0,
          xpEarned: input.xpEarned,
        });
      }
    });
  }

  /**
   * Atomically books one completed paradigm lesson or SRS turn: updates the single `conjugation`
   * SRS card (one scheduled planning per local day), writes a review log, updates earned pillars
   * (clearing pillars only on a scheduled lapse, never on voluntary `extra_practice`), upserts all
   * per-form stats in `paradigm_form_progress`, and books daily activity.
   */
  applyParadigmTurn(
    input: TrackerParadigmTurnInput,
    computeNext: ComputeNextCard
  ): TrackerCardDecision {
    return this.db.transaction((tx) => {
      const existing = tx
        .select()
        .from(srsCards)
        .where(eq(srsCards.itemId, input.paradigmId))
        .get();
      const currentCard = existing ?? buildDefaultCard(input.paradigmId, "conjugation");
      const { lastReviewedAt } = currentCard;
      const isAnsweredToday =
        lastReviewedAt !== null && isSameLocalDay(lastReviewedAt, input.nowMs);
      const attemptType: Exclude<SrsAttemptType, "contextual_practice" | "skipped_check"> =
        isAnsweredToday ? "extra_practice" : "scheduled";

      const decision = computeNext({
        card: currentCard,
        itemType: "conjugation",
        attemptType,
      });

      tx.insert(srsCards)
        .values({
          itemId: input.paradigmId,
          itemType: "conjugation",
          meaningQualified: decision.meaningQualified,
          ...decision.nextState,
        })
        .onConflictDoUpdate({
          target: srsCards.itemId,
          set: {
            itemType: "conjugation",
            meaningQualified: decision.meaningQualified,
            ...decision.nextState,
          },
        })
        .run();

      const primaryPillar: SkillPillar = input.passedPillars.includes("grammar_roots")
        ? "grammar_roots"
        : (input.passedPillars[0] ?? "vocabulary");

      tx.insert(srsReviewLogs)
        .values({
          itemId: input.paradigmId,
          itemType: "conjugation",
          attemptType,
          skillPillar: primaryPillar,
          rating: input.rating,
          isCorrect: input.isCardCorrect ? 1 : 0,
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

      if (!input.isCardCorrect) {
        // Voluntary extra_practice mistakes never erase earned pillars; only scheduled lapses do.
        if (attemptType === "scheduled") {
          tx.delete(srsItemPillars).where(eq(srsItemPillars.itemId, input.paradigmId)).run();
        }
      } else {
        for (const pillar of input.passedPillars) {
          tx.insert(srsItemPillars)
            .values({
              itemId: input.paradigmId,
              skillPillar: pillar,
              passedAt: input.nowMs,
            })
            .onConflictDoUpdate({
              target: [srsItemPillars.itemId, srsItemPillars.skillPillar],
              set: { passedAt: input.nowMs },
            })
            .run();
        }
      }

      for (const formOutcome of input.formOutcomes) {
        tx.insert(paradigmFormProgress)
          .values({
            paradigmId: input.paradigmId,
            person: formOutcome.person,
            attempts: 1,
            correctCount: formOutcome.isCorrect ? 1 : 0,
            lastIsCorrect: formOutcome.isCorrect ? 1 : 0,
            lastPracticedAt: input.nowMs,
          })
          .onConflictDoUpdate({
            target: [paradigmFormProgress.paradigmId, paradigmFormProgress.person],
            set: {
              attempts: sql`${paradigmFormProgress.attempts} + 1`,
              correctCount: formOutcome.isCorrect
                ? sql`${paradigmFormProgress.correctCount} + 1`
                : paradigmFormProgress.correctCount,
              lastIsCorrect: formOutcome.isCorrect ? 1 : 0,
              lastPracticedAt: input.nowMs,
            },
          })
          .run();
      }

      this.upsertDailyActivity(tx, {
        dateIso: input.todayIso,
        studySeconds: input.studySeconds,
        reviewsCompleted: input.isLessonCompletion ? 0 : input.isCardCorrect ? 1 : 0,
        lessonsCompleted: input.isLessonCompletion ? 1 : 0,
        xpEarned: input.xpEarned,
      });

      return decision;
    });
  }

  /**
   * Books XP-only study activity (speaking practice, lesson completion). `alsoWrite` stores what
   * the XP is for in the same transaction, so both are kept or neither. It must write on `tx`.
   */
  applyDailyActivity(input: TrackerActivityInput, alsoWrite?: (tx: TrackerTx) => void): void {
    this.db.transaction((tx) => {
      alsoWrite?.(tx);
      this.upsertDailyActivity(tx, input);
    });
  }

  /** Full stats snapshot including the longest streak across all history. */
  getStatsSnapshot(todayIso: string): TrackerStats {
    return queryStatsSnapshot(this.db, todayIso);
  }

  public countActiveLearningDays(): number {
    return countActiveDays(this.db);
  }

  /** Counts distinct active days after the local day of `moment`; that day itself is excluded. */
  public countActiveLearningDaysAfter(moment: Date): number {
    return countActiveDays(this.db, moment);
  }

  /**
   * A correct answer proves its pillar and a mistake takes it back. A planned mistake is a lapse,
   * after which every pillar must be proven again.
   */
  private updatePillars(
    tx: TrackerTx,
    input: TrackerAttemptInput,
    attemptType: SrsAttemptType
  ): void {
    if (attemptType === "retry") return;
    if (!input.isCorrect) {
      tx.delete(srsItemPillars)
        .where(
          and(
            eq(srsItemPillars.itemId, input.itemId),
            attemptType === "scheduled"
              ? undefined
              : eq(srsItemPillars.skillPillar, input.skillPillar)
          )
        )
        .run();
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

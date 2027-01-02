import { and, desc, gte, SQL, sql } from "drizzle-orm";
import { dailyActivity, srsCards } from "../../../db/schema";
import { getSrsItemPolicy } from "../../../engine/srsItemPolicy";
import { deriveMasteryStatus } from "../../../engine/srsMastery";
import { DAILY_GOAL_XP } from "../../config/dailyGoalOptions";
import { toLocalIsoDate } from "../../utils/localDate";
import { isActiveDay } from "./activityStatsQueries";
import { BaseRepository } from "./BaseRepository";
import {
  DUE_PARADIGM_CARD_WHERE,
  DUE_SCRIPT_CARD_WHERE,
  DueParadigmReviewCard,
  DueReviewCard,
  DueScriptReviewCard,
  ParadigmQueueOptions,
  queryDueParadigmCards,
  queryDueScriptCards,
  queryDueWordCards,
  queryForgettingLoad,
  queryLearnedPracticeCards,
  queryReviewCardsByIds,
  queryStruggleReviewCards,
  queryStruggleRows,
  STRUGGLE_WORD_WHERE,
} from "./reviewQueueQueries";
import { queryScriptMasteryBreakdown, ScriptMasteryBreakdown } from "./scriptMasteryQueries";
import {
  ACTIVE_LEARNED_WORD_WHERE,
  ACTIVE_PARADIGM_CARD_WHERE,
  ACTIVE_SCRIPT_CARD_WHERE,
  ACTIVE_WORD_CARD_WHERE,
  dueOn,
  queryPillarCounts,
} from "./srsCardQueries";
import { isWordLearnedForCurriculum } from "./wordQualification";

export interface VocabularyBreakdown {
  total: number;
  newCount: number;
  learningCount: number;
  reviewCount: number;
  almostMasteredCount: number;
  masteredCount: number;
  dueNowCount: number;
}

export interface StruggleWordItem {
  id: string;
  suraytLat: string;
  suraytSerto: string;
  translationNl: string;
  rootRadicals: string | null;
  audioUrl: string | null;
  audioAltUrl: string | null;
  lapses: number;
  totalReviews: number;
  totalCorrect: number;
}

export interface HeatmapDayCell {
  dateIso: string;
  studySeconds: number;
  reviewsCompleted: number;
  xpEarned: number;
  intensity: 0 | 1 | 2 | 3 | 4;
}

export class AnalyticsRepository extends BaseRepository {
  /** Due letters and vowels for one round; see `selectDueItems` for the order. */
  getDueScriptReviewQueue(limit = 2, nowMs = Date.now()): DueScriptReviewCard[] {
    return queryDueScriptCards(this.db, limit, nowMs);
  }

  getDueScriptReviewCount(nowMs = Date.now()): number {
    return this.countCards(and(DUE_SCRIPT_CARD_WHERE, dueOn(nowMs)));
  }

  getScriptLearnedCount(): number {
    return this.countCards(and(ACTIVE_SCRIPT_CARD_WHERE, gte(srsCards.repetitions, 1)));
  }

  /** Due paradigms for one round; returns empty while `conjugation.schedulable` is false. */
  getDueParadigmReviewQueue(
    limit = 2,
    nowMs = Date.now(),
    options?: ParadigmQueueOptions
  ): DueParadigmReviewCard[] {
    return queryDueParadigmCards(this.db, limit, nowMs, options);
  }

  getDueParadigmReviewCount(nowMs = Date.now(), options?: ParadigmQueueOptions): number {
    if (!options?.ignoreSchedulable && !getSrsItemPolicy("conjugation").schedulable) {
      return 0;
    }
    return this.countCards(and(DUE_PARADIGM_CARD_WHERE, dueOn(nowMs)));
  }

  getParadigmLearnedCount(options?: ParadigmQueueOptions): number {
    if (!options?.ignoreSchedulable && !getSrsItemPolicy("conjugation").schedulable) {
      return 0;
    }
    return this.countCards(and(ACTIVE_PARADIGM_CARD_WHERE, gte(srsCards.repetitions, 1)));
  }

  /** Due words for one round; see `selectDueItems` for the order. */
  getDueReviewQueue(limit = 10, nowMs = Date.now()): DueReviewCard[] {
    return queryDueWordCards(this.db, limit, nowMs);
  }

  getLearnedPracticeQueue(limit = 10): DueReviewCard[] {
    return queryLearnedPracticeCards(this.db, limit, Date.now());
  }

  getStruggleReviewCards(limit = 10): DueReviewCard[] {
    return queryStruggleReviewCards(this.db, limit, Date.now());
  }

  /** Cards for a round of exactly these words, whether or not they already count as learned. */
  getReviewCardsByIds(wordIds: readonly string[]): DueReviewCard[] {
    return queryReviewCardsByIds(this.db, wordIds, Date.now());
  }

  /** How much the learner is expected to have forgotten in the next planned round. */
  getForgettingLoad(
    wordCount: number,
    scriptCount: number,
    nowMs = Date.now(),
    paradigmCount = 0
  ): number {
    return queryForgettingLoad(this.db, wordCount, scriptCount, nowMs, paradigmCount);
  }

  getVocabularyBreakdown(nowMs = Date.now()): VocabularyBreakdown {
    const cards = this.db
      .select({
        itemId: srsCards.itemId,
        status: srsCards.status,
        stability: srsCards.stability,
        intervalDays: srsCards.intervalDays,
        lastReviewedAt: srsCards.lastReviewedAt,
        repetitions: srsCards.repetitions,
        meaningQualified: srsCards.meaningQualified,
      })
      .from(srsCards)
      .where(ACTIVE_WORD_CARD_WHERE)
      .all();
    let newCount = 0;
    let learningCount = 0;
    let reviewCount = 0;
    let almostMasteredCount = 0;
    let masteredCount = 0;
    const pillarCounts = queryPillarCounts(this.db);
    const policy = getSrsItemPolicy("word");

    for (const c of cards) {
      const mastery = deriveMasteryStatus(c, pillarCounts.get(c.itemId) ?? 0, policy, nowMs);
      const isLearned = isWordLearnedForCurriculum(c.repetitions, c.meaningQualified);
      if (c.status === "new" || !isLearned) newCount += 1;
      else if (mastery === "mastered") masteredCount += 1;
      else if (mastery === "almost_mastered") almostMasteredCount += 1;
      else if (c.status === "learning") learningCount += 1;
      else reviewCount += 1;
    }

    return {
      total: cards.length,
      newCount,
      learningCount,
      reviewCount,
      almostMasteredCount,
      masteredCount,
      dueNowCount: this.countDueWords(nowMs),
    };
  }

  private countCards(where: SQL | undefined): number {
    const row = this.db
      .select({ count: sql<number>`count(*)` })
      .from(srsCards)
      .where(where)
      .get();
    return row?.count ?? 0;
  }

  /** Same number as `getVocabularyBreakdown().dueNowCount`, without loading the cards. */
  countDueWords(nowMs = Date.now()): number {
    return this.countCards(and(ACTIVE_LEARNED_WORD_WHERE, dueOn(nowMs)));
  }

  hasLearnedWord(): boolean {
    const row = this.db
      .select({ found: sql<number>`1` })
      .from(srsCards)
      .where(ACTIVE_LEARNED_WORD_WHERE)
      .limit(1)
      .get();
    return row !== undefined;
  }

  /** Number of struggle words up to `limit`, without loading the words themselves. */
  countStruggleWords(limit: number): number {
    return Math.min(limit, this.countCards(STRUGGLE_WORD_WHERE));
  }

  getStruggleWords(limit = 10): StruggleWordItem[] {
    return queryStruggleRows(this.db, limit).map(({ word, card }) => ({
      id: word.id,
      suraytLat: word.suraytLat,
      suraytSerto: word.suraytSerto,
      translationNl: word.translationNl,
      rootRadicals: word.rootRadicals,
      audioUrl: word.audioUrl,
      audioAltUrl: word.audioAltUrl,
      lapses: card.lapses,
      totalReviews: card.totalReviews,
      totalCorrect: card.totalCorrect,
    }));
  }

  getYearlyActivityHeatmap(daysCount = 140, nowDate = new Date()): HeatmapDayCell[] {
    const existingRows = this.db
      .select()
      .from(dailyActivity)
      .orderBy(desc(dailyActivity.dateIso))
      .limit(366)
      .all();

    const activityMap = new Map(existingRows.map((r) => [r.dateIso, r]));
    const result: HeatmapDayCell[] = [];
    const today = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());

    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const iso = toLocalIsoDate(d);
      const entry = activityMap.get(iso);

      const reviews = entry?.reviewsCompleted ?? 0;
      const xp = entry?.xpEarned ?? 0;
      let intensity: 0 | 1 | 2 | 3 | 4 = 0;

      if (reviews >= 35 || xp >= 300) intensity = 4;
      else if (reviews >= 20 || xp >= 150) intensity = 3;
      else if (reviews >= 8 || xp >= DAILY_GOAL_XP.calm) intensity = 2;
      else if (entry && isActiveDay(entry)) intensity = 1;

      result.push({
        dateIso: iso,
        studySeconds: entry?.studySeconds ?? 0,
        reviewsCompleted: reviews,
        xpEarned: xp,
        intensity,
      });
    }

    return result;
  }

  getScriptMasteryBreakdown(nowMs = Date.now()): ScriptMasteryBreakdown {
    return queryScriptMasteryBreakdown(this.db, nowMs);
  }
}

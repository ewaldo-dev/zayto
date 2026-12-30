import { and, asc, desc, eq, gt, gte, inArray, lte, ne, sql } from "drizzle-orm";
import {
  alphabetLetters,
  alphabetVowels,
  dailyActivity,
  SkillPillar,
  srsCards,
  srsReviewLogs,
  SrsStatus,
  WordRow,
  words,
} from "../../../db/schema";
import { toLocalIsoDate } from "../../utils/localDate";
import { BaseRepository } from "./BaseRepository";
import { queryPillarCounts, queryPillarsByItem, queryStrongWordMastery } from "./srsCardQueries";
import { mapLetterRow, mapVowelRow } from "./AlphabetRepository";
import type { AlphabetLetterItem, AlphabetVowelItem } from "./AlphabetRepository";
import { isWordLearnedForCurriculum } from "./wordQualification";
import { isScriptVariantLetter, ScriptItemKind } from "../../../engine/scriptItemKind";
import { getSrsItemPolicy } from "../../../engine/srsItemPolicy";
import { deriveMasteryStatus, MasteryStatus } from "../../../engine/srsMastery";

export interface DueReviewCard {
  word: WordRow;
  status: MasteryStatus;
  intervalDays: number;
  repetitions: number;
  correctStreak: number;
  lapses: number;
  avgResponseMs: number;
  passedPillars: SkillPillar[];
}

export interface DueScriptReviewCard {
  itemId: string;
  itemType: "letter" | "vowel";
  itemKind: ScriptItemKind;
  letter?: AlphabetLetterItem;
  vowel?: AlphabetVowelItem;
  status: SrsStatus;
  repetitions: number;
  lapses: number;
  nextReviewAt: number;
  passedPillars: SkillPillar[];
  lastIncorrectAt: number | null;
}

export interface VocabularyBreakdown {
  total: number;
  newCount: number;
  learningCount: number;
  reviewCount: number;
  almostMasteredCount: number;
  masteredCount: number;
  dueNowCount: number;
  avgFluencyMs: number;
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
  errorRatePercent: number;
  avgResponseMs: number;
}

export interface HeatmapDayCell {
  dateIso: string;
  studySeconds: number;
  reviewsCompleted: number;
  xpEarned: number;
  intensity: 0 | 1 | 2 | 3 | 4;
}

export interface ScriptCategoryProgress {
  learned: number;
  mastered: number;
  total: number;
}

export interface ScriptMasteryItem {
  id: string;
  kind: "base_letter" | "variant" | "vowel";
  serto: string;
  sound: string;
  nameLat: string;
  status: MasteryStatus;
  isLearned: boolean;
  lapses: number;
  totalReviews: number;
  totalCorrect: number;
  errorRatePercent: number;
}

export interface ScriptMasteryBreakdown {
  baseLetters: ScriptCategoryProgress;
  variants: ScriptCategoryProgress;
  vowels: ScriptCategoryProgress;
  totalItems: number;
  learnedTotal: number;
  masteredTotal: number;
  weakItems: ScriptMasteryItem[];
  allItems: ScriptMasteryItem[];
}

const REVIEW_STATUS_ORDER: Record<string, number> = {
  learning: 1,
  review: 2,
  new: 3,
};

function isCardDueForReview(status: string, nextReviewAt: number, nowMs: number): boolean {
  return status !== "new" && nextReviewAt <= nowMs;
}

/** SQL twin of `isWordLearnedForCurriculum` for words that left the "new" status. */
const LEARNED_WORD_WHERE = and(
  eq(srsCards.itemType, "word"),
  ne(srsCards.status, "new"),
  gte(srsCards.repetitions, 1),
  ne(srsCards.meaningQualified, 0)
);

const STRUGGLE_WORD_CANDIDATES = and(
  eq(srsCards.itemType, "word"),
  ne(srsCards.status, "new"),
  eq(srsCards.meaningQualified, 1),
  gt(srsCards.totalReviews, 0)
);

type StruggleCardFields = Pick<
  typeof srsCards.$inferSelect,
  "repetitions" | "meaningQualified" | "lapses" | "totalReviews" | "totalCorrect"
>;

function isStruggleCard(card: StruggleCardFields): boolean {
  return (
    isWordLearnedForCurriculum(card.repetitions, card.meaningQualified) &&
    (card.lapses > 0 || card.totalCorrect < card.totalReviews)
  );
}

export class AnalyticsRepository extends BaseRepository {
  private hydrateDueCards(
    slice: { word: WordRow; card: typeof srsCards.$inferSelect }[],
    nowMs = Date.now()
  ): DueReviewCard[] {
    if (!slice.length) return [];

    const itemIds = slice.map((s) => s.word.id);
    const pillarsByItem = queryPillarsByItem(this.db, itemIds);

    const policy = getSrsItemPolicy("word");
    return slice.map(({ word, card }) => {
      const passedPillars = pillarsByItem.get(word.id) ?? [];
      return {
        word,
        status: deriveMasteryStatus(card, passedPillars.length, policy, nowMs),
        intervalDays: card.intervalDays,
        repetitions: card.repetitions,
        correctStreak: card.correctStreak,
        lapses: card.lapses,
        avgResponseMs: card.avgResponseMs,
        passedPillars,
      };
    });
  }

  getDueScriptReviewQueue(
    limit = 2,
    nowMs = Date.now(),
    includeScript = true
  ): DueScriptReviewCard[] {
    if (!includeScript || limit <= 0) return [];

    const cards = this.db
      .select()
      .from(srsCards)
      .where(
        and(
          inArray(srsCards.itemType, ["letter", "vowel"]),
          ne(srsCards.status, "new"),
          lte(srsCards.nextReviewAt, nowMs)
        )
      )
      .all();
    if (!cards.length) return [];

    const dueLetterIds = cards.filter((c) => c.itemType === "letter").map((c) => c.itemId);
    const dueVowelIds = cards.filter((c) => c.itemType === "vowel").map((c) => c.itemId);

    const letters = dueLetterIds.length
      ? this.db
          .select()
          .from(alphabetLetters)
          .where(inArray(alphabetLetters.id, dueLetterIds))
          .all()
          .map(mapLetterRow)
      : [];
    const vowels = dueVowelIds.length
      ? this.db
          .select()
          .from(alphabetVowels)
          .where(and(eq(alphabetVowels.system, "surayt"), inArray(alphabetVowels.id, dueVowelIds)))
          .all()
          .filter((v) => Boolean(v.symbolSerto && v.latinValue))
          .map(mapVowelRow)
      : [];
    const letterById = new Map(letters.map((letter) => [letter.id, letter]));
    const vowelById = new Map(vowels.map((vowel) => [vowel.id, vowel]));

    const valid: {
      card: typeof srsCards.$inferSelect;
      itemType: "letter" | "vowel";
      itemKind: ScriptItemKind;
      letter?: AlphabetLetterItem;
      vowel?: AlphabetVowelItem;
    }[] = [];
    for (const card of cards) {
      if (card.itemType === "letter") {
        const letter = letterById.get(card.itemId);
        if (!letter) continue;
        valid.push({
          card,
          itemType: "letter",
          itemKind: isScriptVariantLetter(letter) ? "variant" : "base_letter",
          letter,
        });
        continue;
      }
      const vowel = vowelById.get(card.itemId);
      if (!vowel) continue;
      valid.push({ card, itemType: "vowel", itemKind: "vowel", vowel });
    }
    if (!valid.length) return [];

    const itemIds = valid.map(({ card }) => card.itemId);
    const pillarsByItem = queryPillarsByItem(this.db, itemIds);
    const incorrectRows = this.db
      .select({
        itemId: srsReviewLogs.itemId,
        lastIncorrectAt: sql<number>`max(${srsReviewLogs.reviewedAt})`,
      })
      .from(srsReviewLogs)
      .where(
        and(
          inArray(srsReviewLogs.itemId, itemIds),
          eq(srsReviewLogs.isCorrect, 0),
          ne(srsReviewLogs.attemptType, "retry")
        )
      )
      .groupBy(srsReviewLogs.itemId)
      .all();

    const lastIncorrectByItem = new Map<string, number>(
      incorrectRows.map((row) => [row.itemId, Number(row.lastIncorrectAt)])
    );

    const hydrated = valid.map(({ card, itemType, itemKind, letter, vowel }) => ({
      itemId: card.itemId,
      itemType,
      itemKind,
      letter,
      vowel,
      status: card.status,
      repetitions: card.repetitions,
      lapses: card.lapses,
      nextReviewAt: card.nextReviewAt,
      passedPillars: pillarsByItem.get(card.itemId) ?? [],
      lastIncorrectAt: lastIncorrectByItem.get(card.itemId) ?? null,
    }));

    hydrated.sort((a, b) => {
      const errorA = a.lapses > 0 ? 1 : 0;
      const errorB = b.lapses > 0 ? 1 : 0;
      if (errorA !== errorB) return errorB - errorA;
      if ((a.lastIncorrectAt ?? -1) !== (b.lastIncorrectAt ?? -1)) {
        return (b.lastIncorrectAt ?? -1) - (a.lastIncorrectAt ?? -1);
      }
      if (a.lapses !== b.lapses) return b.lapses - a.lapses;
      if (a.nextReviewAt !== b.nextReviewAt) return a.nextReviewAt - b.nextReviewAt;
      return a.itemId.localeCompare(b.itemId);
    });

    return hydrated.slice(0, limit);
  }

  private countValidScriptCards(cards: readonly { itemId: string; itemType: string }[]): number {
    if (!cards.length) return 0;
    const letterIds = cards.filter((c) => c.itemType === "letter").map((c) => c.itemId);
    const vowelIds = cards.filter((c) => c.itemType === "vowel").map((c) => c.itemId);

    const validLetterIds = new Set(
      letterIds.length
        ? this.db
            .select({ id: alphabetLetters.id })
            .from(alphabetLetters)
            .where(inArray(alphabetLetters.id, letterIds))
            .all()
            .map((r) => r.id)
        : []
    );
    const validVowelIds = new Set(
      vowelIds.length
        ? this.db
            .select({
              id: alphabetVowels.id,
              symbolSerto: alphabetVowels.symbolSerto,
              latinValue: alphabetVowels.latinValue,
            })
            .from(alphabetVowels)
            .where(and(eq(alphabetVowels.system, "surayt"), inArray(alphabetVowels.id, vowelIds)))
            .all()
            .filter((v) => Boolean(v.symbolSerto && v.latinValue))
            .map((r) => r.id)
        : []
    );

    let count = 0;
    for (const card of cards) {
      if (card.itemType === "letter" && validLetterIds.has(card.itemId)) count += 1;
      else if (card.itemType === "vowel" && validVowelIds.has(card.itemId)) count += 1;
    }
    return count;
  }

  getDueScriptReviewCount(nowMs = Date.now(), includeScript = true): number {
    if (!includeScript) return 0;
    const dueCards = this.db
      .select({ itemId: srsCards.itemId, itemType: srsCards.itemType })
      .from(srsCards)
      .where(
        and(
          inArray(srsCards.itemType, ["letter", "vowel"]),
          ne(srsCards.status, "new"),
          lte(srsCards.nextReviewAt, nowMs)
        )
      )
      .all();
    return this.countValidScriptCards(dueCards);
  }

  getScriptLearnedCount(): number {
    const learnedCards = this.db
      .select({ itemId: srsCards.itemId, itemType: srsCards.itemType })
      .from(srsCards)
      .where(and(inArray(srsCards.itemType, ["letter", "vowel"]), gte(srsCards.repetitions, 1)))
      .all();
    return this.countValidScriptCards(learnedCards);
  }

  getDueReviewQueue(limit = 10, nowMs = Date.now()): DueReviewCard[] {
    const joined = this.db
      .select({
        word: words,
        card: srsCards,
      })
      .from(srsCards)
      .innerJoin(words, eq(words.id, srsCards.itemId))
      .where(
        and(
          eq(srsCards.itemType, "word"),
          ne(srsCards.status, "new"),
          eq(srsCards.meaningQualified, 1),
          lte(srsCards.nextReviewAt, nowMs)
        )
      )
      .all()
      .filter((r) => isWordLearnedForCurriculum(r.card.repetitions, r.card.meaningQualified));

    joined.sort((a, b) => {
      const sA = REVIEW_STATUS_ORDER[a.card.status] ?? 4;
      const sB = REVIEW_STATUS_ORDER[b.card.status] ?? 4;
      if (sA !== sB) return sA - sB;
      const tierDiff = (a.word.priorityTier ?? 2) - (b.word.priorityTier ?? 2);
      if (tierDiff !== 0) return tierDiff;
      const lapseDiff = b.card.lapses - a.card.lapses;
      if (lapseDiff !== 0) return lapseDiff;
      return a.card.nextReviewAt - b.card.nextReviewAt;
    });

    return this.hydrateDueCards(joined.slice(0, limit), nowMs);
  }

  getLearnedPracticeQueue(limit = 10): DueReviewCard[] {
    const joined = this.db
      .select({
        word: words,
        card: srsCards,
      })
      .from(srsCards)
      .innerJoin(words, eq(words.id, srsCards.itemId))
      .where(
        and(
          eq(srsCards.itemType, "word"),
          ne(srsCards.status, "new"),
          eq(srsCards.meaningQualified, 1)
        )
      )
      .all()
      .filter((r) => isWordLearnedForCurriculum(r.card.repetitions, r.card.meaningQualified));

    joined.sort((a, b) => {
      const tierDiff = (a.word.priorityTier ?? 2) - (b.word.priorityTier ?? 2);
      if (tierDiff !== 0) return tierDiff;
      const lapseDiff = b.card.lapses - a.card.lapses;
      if (lapseDiff !== 0) return lapseDiff;
      const reviewedA = a.card.lastReviewedAt ?? 0;
      const reviewedB = b.card.lastReviewedAt ?? 0;
      if (reviewedA !== reviewedB) return reviewedA - reviewedB;
      return a.card.nextReviewAt - b.card.nextReviewAt;
    });

    return this.hydrateDueCards(joined.slice(0, limit));
  }

  getStruggleReviewCards(limit = 10): DueReviewCard[] {
    const rows = this.db
      .select({
        word: words,
        card: srsCards,
      })
      .from(srsCards)
      .innerJoin(words, eq(words.id, srsCards.itemId))
      .where(
        and(
          eq(srsCards.itemType, "word"),
          ne(srsCards.status, "new"),
          eq(srsCards.meaningQualified, 1),
          gt(srsCards.totalReviews, 0)
        )
      )
      .all()
      .filter(
        ({ card }) =>
          isWordLearnedForCurriculum(card.repetitions, card.meaningQualified) &&
          (card.lapses > 0 || card.totalCorrect < card.totalReviews)
      );

    rows.sort((a, b) => {
      if (b.card.lapses !== a.card.lapses) return b.card.lapses - a.card.lapses;
      const errA = (a.card.totalReviews - a.card.totalCorrect) / a.card.totalReviews;
      const errB = (b.card.totalReviews - b.card.totalCorrect) / b.card.totalReviews;
      if (errB !== errA) return errB - errA;
      return b.card.avgResponseMs - a.card.avgResponseMs;
    });

    return this.hydrateDueCards(rows.slice(0, limit));
  }

  getVocabularyBreakdown(nowMs = Date.now()): VocabularyBreakdown {
    const cards = this.db.select().from(srsCards).where(eq(srsCards.itemType, "word")).all();
    let newCount = 0;
    let learningCount = 0;
    let reviewCount = 0;
    let almostMasteredCount = 0;
    let masteredCount = 0;
    let dueNowCount = 0;
    let msSum = 0;
    let msCount = 0;
    const strongMastery = queryStrongWordMastery(this.db, nowMs);

    for (const c of cards) {
      const mastery = strongMastery.get(c.itemId);
      const isLearned = isWordLearnedForCurriculum(c.repetitions, c.meaningQualified);
      if (c.status === "new" || !isLearned) newCount += 1;
      else if (mastery === "mastered") masteredCount += 1;
      else if (mastery === "almost_mastered") almostMasteredCount += 1;
      else if (c.status === "learning") learningCount += 1;
      else reviewCount += 1;

      if (isLearned && isCardDueForReview(c.status, c.nextReviewAt, nowMs)) {
        dueNowCount += 1;
      }
      if (isLearned && c.avgResponseMs > 0) {
        msSum += c.avgResponseMs;
        msCount += 1;
      }
    }

    return {
      total: cards.length,
      newCount,
      learningCount,
      reviewCount,
      almostMasteredCount,
      masteredCount,
      dueNowCount,
      avgFluencyMs: msCount > 0 ? Math.round(msSum / msCount) : 0,
    };
  }

  /** Same number as `getVocabularyBreakdown().dueNowCount`, without loading the cards. */
  countDueWords(nowMs = Date.now()): number {
    const row = this.db
      .select({ count: sql<number>`count(*)` })
      .from(srsCards)
      .where(and(LEARNED_WORD_WHERE, lte(srsCards.nextReviewAt, nowMs)))
      .get();
    return row?.count ?? 0;
  }

  hasLearnedWord(): boolean {
    const row = this.db
      .select({ found: sql<number>`1` })
      .from(srsCards)
      .where(LEARNED_WORD_WHERE)
      .limit(1)
      .get();
    return row !== undefined;
  }

  /** Number of struggle words up to `limit`, without loading the words themselves. */
  countStruggleWords(limit: number): number {
    const cards = this.db
      .select({
        repetitions: srsCards.repetitions,
        meaningQualified: srsCards.meaningQualified,
        lapses: srsCards.lapses,
        totalReviews: srsCards.totalReviews,
        totalCorrect: srsCards.totalCorrect,
      })
      .from(srsCards)
      .innerJoin(words, eq(words.id, srsCards.itemId))
      .where(STRUGGLE_WORD_CANDIDATES)
      .all();
    return Math.min(limit, cards.filter(isStruggleCard).length);
  }

  getStruggleWords(limit = 10): StruggleWordItem[] {
    const rows = this.db
      .select({
        word: words,
        card: srsCards,
      })
      .from(srsCards)
      .innerJoin(words, eq(words.id, srsCards.itemId))
      .where(STRUGGLE_WORD_CANDIDATES)
      .all()
      .filter(({ card }) => isStruggleCard(card));

    rows.sort((a, b) => {
      if (b.card.lapses !== a.card.lapses) return b.card.lapses - a.card.lapses;
      const errA = (a.card.totalReviews - a.card.totalCorrect) / a.card.totalReviews;
      const errB = (b.card.totalReviews - b.card.totalCorrect) / b.card.totalReviews;
      if (errB !== errA) return errB - errA;
      return b.card.avgResponseMs - a.card.avgResponseMs;
    });

    return rows.slice(0, limit).map(({ word, card }) => ({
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
      errorRatePercent:
        card.totalReviews > 0
          ? Math.round(((card.totalReviews - card.totalCorrect) / card.totalReviews) * 100)
          : 0,
      avgResponseMs: card.avgResponseMs,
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
      else if (reviews >= 8 || xp >= 60) intensity = 2;
      else if (reviews >= 1 || xp > 0) intensity = 1;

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
    const letters = this.db
      .select()
      .from(alphabetLetters)
      .orderBy(asc(alphabetLetters.orderSyriac))
      .all();
    const vowels = this.db
      .select()
      .from(alphabetVowels)
      .where(eq(alphabetVowels.system, "surayt"))
      .orderBy(asc(alphabetVowels.orderIndex))
      .all()
      .filter((v) => Boolean(v.symbolSerto && v.latinValue));

    const cards = this.db
      .select()
      .from(srsCards)
      .where(inArray(srsCards.itemType, ["letter", "vowel"]))
      .all();
    const cardById = new Map(cards.map((c) => [c.itemId, c]));
    const pillarCounts = queryPillarCounts(this.db);
    const resolveStatus = (itemId: string, kind: ScriptItemKind): MasteryStatus => {
      const card = cardById.get(itemId);
      if (!card) return "new";
      const policy = getSrsItemPolicy(card.itemType, kind);
      return deriveMasteryStatus(card, pillarCounts.get(itemId) ?? 0, policy, nowMs);
    };

    const baseLetters: ScriptCategoryProgress = { learned: 0, mastered: 0, total: 0 };
    const variants: ScriptCategoryProgress = { learned: 0, mastered: 0, total: 0 };
    const vowelProg: ScriptCategoryProgress = { learned: 0, mastered: 0, total: 0 };
    const allItems: ScriptMasteryItem[] = [];

    for (const letter of letters) {
      const isVariant = isScriptVariantLetter(letter);
      const bucket = isVariant ? variants : baseLetters;
      bucket.total += 1;

      const card = cardById.get(letter.id);
      const status = resolveStatus(letter.id, isVariant ? "variant" : "base_letter");
      const isLearned = Boolean(card && card.repetitions >= 1);
      if (isLearned) bucket.learned += 1;
      if (status === "mastered") bucket.mastered += 1;

      const totalReviews = card?.totalReviews ?? 0;
      const totalCorrect = card?.totalCorrect ?? 0;
      allItems.push({
        id: letter.id,
        kind: isVariant ? "variant" : "base_letter",
        serto: letter.sertoIsolated,
        sound: letter.latinChar,
        nameLat: letter.nameLat,
        status,
        isLearned,
        lapses: card?.lapses ?? 0,
        totalReviews,
        totalCorrect,
        errorRatePercent:
          totalReviews > 0 ? Math.round(((totalReviews - totalCorrect) / totalReviews) * 100) : 0,
      });
    }

    for (const vowel of vowels) {
      vowelProg.total += 1;
      const card = cardById.get(vowel.id);
      const status = resolveStatus(vowel.id, "vowel");
      const isLearned = Boolean(card && card.repetitions >= 1);
      if (isLearned) vowelProg.learned += 1;
      if (status === "mastered") vowelProg.mastered += 1;

      const totalReviews = card?.totalReviews ?? 0;
      const totalCorrect = card?.totalCorrect ?? 0;
      allItems.push({
        id: vowel.id,
        kind: "vowel",
        serto: vowel.symbolSerto,
        sound: vowel.latinValue,
        nameLat: vowel.nameLat,
        status,
        isLearned,
        lapses: card?.lapses ?? 0,
        totalReviews,
        totalCorrect,
        errorRatePercent:
          totalReviews > 0 ? Math.round(((totalReviews - totalCorrect) / totalReviews) * 100) : 0,
      });
    }

    const weakItems = allItems
      .filter(
        (item) =>
          item.totalReviews > 0 && (item.lapses > 0 || item.totalCorrect < item.totalReviews)
      )
      .sort((a, b) => {
        if (b.lapses !== a.lapses) return b.lapses - a.lapses;
        return b.errorRatePercent - a.errorRatePercent;
      })
      .slice(0, 5);

    return {
      baseLetters,
      variants,
      vowels: vowelProg,
      totalItems: baseLetters.total + variants.total + vowelProg.total,
      learnedTotal: baseLetters.learned + variants.learned + vowelProg.learned,
      masteredTotal: baseLetters.mastered + variants.mastered + vowelProg.mastered,
      weakItems,
      allItems,
    };
  }
}

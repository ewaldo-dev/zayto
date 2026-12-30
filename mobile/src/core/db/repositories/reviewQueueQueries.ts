import { and, eq, gt, inArray, lt, lte, ne, or } from "drizzle-orm";
import {
  alphabetLetters,
  alphabetVowels,
  SkillPillar,
  SrsCardRow,
  srsCards,
  SrsStatus,
  WordRow,
  words,
} from "../../../db/schema";
import { isScriptVariantLetter, ScriptItemKind } from "../../../engine/scriptItemKind";
import { getElapsedDays } from "../../../engine/srs";
import { getSrsItemPolicy } from "../../../engine/srsItemPolicy";
import { deriveMasteryStatus, MasteryStatus } from "../../../engine/srsMastery";
import { selectDueItems } from "../../../engine/srsQueue";
import { mapLetterRow, mapVowelRow } from "./AlphabetRepository";
import type { AlphabetLetterItem, AlphabetVowelItem } from "./AlphabetRepository";
import type { SuraytDrizzleDb } from "./BaseRepository";
import {
  ACTIVE_LEARNED_WORD_WHERE,
  ACTIVE_SCRIPT_CARD_WHERE,
  queryPillarsByItem,
} from "./srsCardQueries";

type ReadDb = Pick<SuraytDrizzleDb, "select">;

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
}

interface WordCardRow {
  word: WordRow;
  card: SrsCardRow;
}

export const DUE_SCRIPT_CARD_WHERE = and(ACTIVE_SCRIPT_CARD_WHERE, ne(srsCards.status, "new"));

/** Learned words with a lapse or any other mistake. */
export const STRUGGLE_WORD_WHERE = and(
  ACTIVE_LEARNED_WORD_WHERE,
  gt(srsCards.totalReviews, 0),
  or(gt(srsCards.lapses, 0), lt(srsCards.totalCorrect, srsCards.totalReviews))
);

function queryWordCards(db: ReadDb, where: ReturnType<typeof and>): WordCardRow[] {
  return db
    .select({ word: words, card: srsCards })
    .from(srsCards)
    .innerJoin(words, eq(words.id, srsCards.itemId))
    .where(where)
    .all();
}

function hydrateWordCards(
  db: ReadDb,
  rows: readonly WordCardRow[],
  nowMs: number
): DueReviewCard[] {
  const pillarsByItem = queryPillarsByItem(
    db,
    rows.map(({ word }) => word.id)
  );
  const policy = getSrsItemPolicy("word");
  return rows.map(({ word, card }) => {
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

export function queryDueWordCards(db: ReadDb, limit: number, nowMs: number): DueReviewCard[] {
  const candidates = queryWordCards(
    db,
    and(ACTIVE_LEARNED_WORD_WHERE, lte(srsCards.nextReviewAt, nowMs))
  ).map((row) => ({
    ...row,
    itemId: row.word.id,
    priorityTier: row.word.priorityTier,
    stability: row.card.stability,
    elapsedDays: getElapsedDays(row.card, nowMs),
  }));
  return hydrateWordCards(db, selectDueItems(candidates, limit), nowMs);
}

export function queryLearnedPracticeCards(
  db: ReadDb,
  limit: number,
  nowMs: number
): DueReviewCard[] {
  const rows = queryWordCards(db, ACTIVE_LEARNED_WORD_WHERE).sort(
    (a, b) =>
      a.word.priorityTier - b.word.priorityTier ||
      b.card.lapses - a.card.lapses ||
      (a.card.lastReviewedAt ?? 0) - (b.card.lastReviewedAt ?? 0) ||
      a.card.nextReviewAt - b.card.nextReviewAt
  );
  return hydrateWordCards(db, rows.slice(0, limit), nowMs);
}

/** Struggle words, most lapses first, then the highest error rate and the slowest answers. */
export function queryStruggleRows(db: ReadDb, limit: number): WordCardRow[] {
  const errorRate = ({ card }: WordCardRow) => 1 - card.totalCorrect / card.totalReviews;
  return queryWordCards(db, STRUGGLE_WORD_WHERE)
    .sort(
      (a, b) =>
        b.card.lapses - a.card.lapses ||
        errorRate(b) - errorRate(a) ||
        b.card.avgResponseMs - a.card.avgResponseMs
    )
    .slice(0, limit);
}

export function queryStruggleReviewCards(
  db: ReadDb,
  limit: number,
  nowMs: number
): DueReviewCard[] {
  return hydrateWordCards(db, queryStruggleRows(db, limit), nowMs);
}

export function queryDueScriptCards(
  db: ReadDb,
  limit: number,
  nowMs: number
): DueScriptReviewCard[] {
  const candidates = db
    .select()
    .from(srsCards)
    .where(and(DUE_SCRIPT_CARD_WHERE, lte(srsCards.nextReviewAt, nowMs)))
    .all()
    .map((card) => ({
      card,
      itemId: card.itemId,
      priorityTier: 1,
      stability: card.stability,
      elapsedDays: getElapsedDays(card, nowMs),
    }));
  const cards = selectDueItems(candidates, limit).map(({ card }) => card);
  if (!cards.length) return [];

  const itemIds = cards.map((card) => card.itemId);
  const pillarsByItem = queryPillarsByItem(db, itemIds);
  const letterById = new Map(
    db
      .select()
      .from(alphabetLetters)
      .where(inArray(alphabetLetters.id, itemIds))
      .all()
      .map((row) => [row.id, mapLetterRow(row)])
  );
  const vowelById = new Map(
    db
      .select()
      .from(alphabetVowels)
      .where(inArray(alphabetVowels.id, itemIds))
      .all()
      .map((row) => [row.id, mapVowelRow(row)])
  );

  return cards.flatMap((card): DueScriptReviewCard[] => {
    const shared = {
      itemId: card.itemId,
      status: card.status,
      repetitions: card.repetitions,
      lapses: card.lapses,
      nextReviewAt: card.nextReviewAt,
      passedPillars: pillarsByItem.get(card.itemId) ?? [],
    };
    if (card.itemType === "vowel") {
      const vowel = vowelById.get(card.itemId);
      return vowel ? [{ ...shared, itemType: "vowel", itemKind: "vowel", vowel }] : [];
    }
    const letter = letterById.get(card.itemId);
    if (!letter) return [];
    const itemKind = isScriptVariantLetter(letter) ? "variant" : "base_letter";
    return [{ ...shared, itemType: "letter", itemKind, letter }];
  });
}

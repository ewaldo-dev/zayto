import { and, asc, desc, eq, gt, inArray, lt, lte, ne, or, SQL } from "drizzle-orm";
import { getLocalMidnight } from "../../utils/localDate";
import {
  alphabetLetters,
  alphabetVowels,
  paradigms,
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
import {
  selectDueItems,
  selectEarlyPracticeItems,
  sumForgettingLoad,
} from "../../../engine/srsQueue";
import { STRUGGLE_EXIT_STREAK } from "../../../engine/srsStruggle";
import { mapLetterRow, mapVowelRow } from "./AlphabetRepository";
import type { AlphabetLetterItem, AlphabetVowelItem } from "./AlphabetRepository";
import type { SuraytDrizzleDb } from "./BaseRepository";
import {
  ACTIVE_LEARNED_WORD_WHERE,
  ACTIVE_PARADIGM_CARD_WHERE,
  ACTIVE_SCRIPT_CARD_WHERE,
  ACTIVE_WORD_CARD_WHERE,
  dueOn,
  queryPillarsByItem,
} from "./srsCardQueries";

type ReadDb = Pick<SuraytDrizzleDb, "select">;

export interface DueReviewCard {
  word: WordRow;
  status: MasteryStatus;
  repetitions: number;
  correctStreak: number;
  passedPillars: SkillPillar[];
  /** Asks this skill first, set for a mistakes round. */
  preferredPillar?: SkillPillar;
}

export interface DueScriptReviewCard {
  itemId: string;
  itemType: "letter" | "vowel";
  itemKind: ScriptItemKind;
  letter?: AlphabetLetterItem;
  vowel?: AlphabetVowelItem;
  status: SrsStatus;
  repetitions: number;
  passedPillars: SkillPillar[];
}

export interface DueParadigmReviewCard {
  paradigmId: string;
  status: SrsStatus;
  repetitions: number;
  passedPillars: SkillPillar[];
}

export interface ParadigmQueueOptions {
  /** Test-only override to inspect paradigm due queues while `schedulable` is still false. */
  ignoreSchedulable?: boolean;
}

interface WordCardRow {
  word: WordRow;
  card: SrsCardRow;
}

export const DUE_SCRIPT_CARD_WHERE = and(ACTIVE_SCRIPT_CARD_WHERE, ne(srsCards.status, "new"));
export const DUE_PARADIGM_CARD_WHERE = and(ACTIVE_PARADIGM_CARD_WHERE, ne(srsCards.status, "new"));

/** Learned words with a past mistake that the learner has not worked off yet. */
export const STRUGGLE_WORD_WHERE = and(
  ACTIVE_LEARNED_WORD_WHERE,
  or(gt(srsCards.lapses, 0), lt(srsCards.totalCorrect, srsCards.totalReviews)),
  or(
    lt(srsCards.correctStreak, STRUGGLE_EXIT_STREAK),
    eq(srsCards.status, "learning"),
    lte(srsCards.intervalDays, 1)
  )
);

/** Only what ranking needs; the full rows are loaded for the selected words alone. */
function queryWordCandidates(db: ReadDb, where: SQL | undefined, nowMs: number) {
  return db
    .select({
      itemId: srsCards.itemId,
      priorityTier: words.priorityTier,
      stability: srsCards.stability,
      intervalDays: srsCards.intervalDays,
      lastReviewedAt: srsCards.lastReviewedAt,
    })
    .from(srsCards)
    .innerJoin(words, eq(words.id, srsCards.itemId))
    .where(where)
    .all()
    .map((row) => ({ ...row, elapsedDays: getElapsedDays(row, nowMs) }));
}

function loadWordCards(
  db: ReadDb,
  selected: readonly { itemId: string }[],
  nowMs: number,
  filter?: SQL
): DueReviewCard[] {
  if (!selected.length) return [];
  const itemIds = selected.map(({ itemId }) => itemId);
  const rows = db
    .select({ word: words, card: srsCards })
    .from(srsCards)
    .innerJoin(words, eq(words.id, srsCards.itemId))
    .where(and(filter, inArray(srsCards.itemId, itemIds)))
    .all();
  const rowById = new Map(rows.map((row) => [row.word.id, row]));
  return hydrateWordCards(
    db,
    itemIds.flatMap((id) => rowById.get(id) ?? []),
    nowMs
  );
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
      repetitions: card.repetitions,
      correctStreak: card.correctStreak,
      passedPillars,
    };
  });
}

function selectDueWords(db: ReadDb, limit: number, nowMs: number) {
  const due = queryWordCandidates(db, and(ACTIVE_LEARNED_WORD_WHERE, dueOn(nowMs)), nowMs);
  return selectDueItems(due, limit);
}

export function queryDueWordCards(db: ReadDb, limit: number, nowMs: number): DueReviewCard[] {
  return loadWordCards(db, selectDueWords(db, limit, nowMs), nowMs);
}

/** The given words in the same order; words without an active card are left out. */
export function queryReviewCardsByIds(
  db: ReadDb,
  wordIds: readonly string[],
  nowMs: number
): DueReviewCard[] {
  const selected = wordIds.map((itemId) => ({ itemId }));
  return loadWordCards(db, selected, nowMs, ACTIVE_WORD_CARD_WHERE);
}

export function queryLearnedPracticeCards(
  db: ReadDb,
  limit: number,
  nowMs: number
): DueReviewCard[] {
  const todayStart = getLocalMidnight(nowMs);
  const learned = queryWordCandidates(db, ACTIVE_LEARNED_WORD_WHERE, nowMs).map((candidate) => ({
    ...candidate,
    isAnsweredToday: candidate.lastReviewedAt !== null && candidate.lastReviewedAt >= todayStart,
  }));
  return loadWordCards(db, selectEarlyPracticeItems(learned, limit), nowMs);
}

/** Difficult words: the shortest correct streak first, then the highest FSRS difficulty. */
export function queryStruggleRows(db: ReadDb, limit: number): WordCardRow[] {
  return db
    .select({ word: words, card: srsCards })
    .from(srsCards)
    .innerJoin(words, eq(words.id, srsCards.itemId))
    .where(STRUGGLE_WORD_WHERE)
    .orderBy(asc(srsCards.correctStreak), desc(srsCards.difficulty), asc(srsCards.itemId))
    .limit(limit)
    .all();
}

export function queryStruggleReviewCards(
  db: ReadDb,
  limit: number,
  nowMs: number
): DueReviewCard[] {
  return hydrateWordCards(db, queryStruggleRows(db, limit), nowMs);
}

function selectDueScriptItems(db: ReadDb, limit: number, nowMs: number) {
  const candidates = db
    .select()
    .from(srsCards)
    .where(and(DUE_SCRIPT_CARD_WHERE, dueOn(nowMs)))
    .all()
    .map((card) => ({
      card,
      itemId: card.itemId,
      priorityTier: 1,
      stability: card.stability,
      elapsedDays: getElapsedDays(card, nowMs),
    }));
  return selectDueItems(candidates, limit);
}

function selectDueParadigmItems(
  db: ReadDb,
  limit: number,
  nowMs: number,
  options?: ParadigmQueueOptions
) {
  if (!options?.ignoreSchedulable && !getSrsItemPolicy("conjugation").schedulable) {
    return [];
  }
  if (limit <= 0) return [];
  const candidates = db
    .select({ card: srsCards })
    .from(srsCards)
    .innerJoin(paradigms, eq(paradigms.id, srsCards.itemId))
    .where(and(DUE_PARADIGM_CARD_WHERE, dueOn(nowMs)))
    .all()
    .map(({ card }) => ({
      card,
      itemId: card.itemId,
      priorityTier: 1,
      stability: card.stability,
      elapsedDays: getElapsedDays(card, nowMs),
    }));
  return selectDueItems(candidates, limit);
}

export function queryDueParadigmCards(
  db: ReadDb,
  limit: number,
  nowMs: number,
  options?: ParadigmQueueOptions
): DueParadigmReviewCard[] {
  const cards = selectDueParadigmItems(db, limit, nowMs, options).map(({ card }) => card);
  if (!cards.length) return [];
  const pillarsByItem = queryPillarsByItem(
    db,
    cards.map((card) => card.itemId)
  );
  return cards.map((card) => ({
    paradigmId: card.itemId,
    status: card.status,
    repetitions: card.repetitions,
    passedPillars: pillarsByItem.get(card.itemId) ?? [],
  }));
}

/** Forgetting load of exactly the items that the next planned round of this size holds. */
export function queryForgettingLoad(
  db: ReadDb,
  wordCount: number,
  scriptCount: number,
  nowMs: number,
  paradigmCount = 0
): number {
  return sumForgettingLoad([
    ...selectDueWords(db, wordCount, nowMs),
    ...selectDueScriptItems(db, scriptCount, nowMs),
    ...selectDueParadigmItems(db, paradigmCount, nowMs),
  ]);
}

export function queryDueScriptCards(
  db: ReadDb,
  limit: number,
  nowMs: number
): DueScriptReviewCard[] {
  const cards = selectDueScriptItems(db, limit, nowMs).map(({ card }) => card);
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

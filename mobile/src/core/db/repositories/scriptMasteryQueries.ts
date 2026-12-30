import { asc, eq } from "drizzle-orm";
import { alphabetLetters, alphabetVowels, srsCards } from "../../../db/schema";
import { isScriptVariantLetter, ScriptItemKind } from "../../../engine/scriptItemKind";
import { getSrsItemPolicy } from "../../../engine/srsItemPolicy";
import { deriveMasteryStatus, MasteryStatus } from "../../../engine/srsMastery";
import type { SuraytDrizzleDb } from "./BaseRepository";
import { ACTIVE_SCRIPT_CARD_WHERE, queryPillarCounts } from "./srsCardQueries";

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

export function queryScriptMasteryBreakdown(
  db: Pick<SuraytDrizzleDb, "select">,
  nowMs: number
): ScriptMasteryBreakdown {
  const letters = db.select().from(alphabetLetters).orderBy(asc(alphabetLetters.orderSyriac)).all();
  const vowels = db
    .select()
    .from(alphabetVowels)
    .where(eq(alphabetVowels.system, "surayt"))
    .orderBy(asc(alphabetVowels.orderIndex))
    .all()
    .filter((v) => Boolean(v.symbolSerto && v.latinValue));

  const cards = db.select().from(srsCards).where(ACTIVE_SCRIPT_CARD_WHERE).all();
  const cardById = new Map(cards.map((c) => [c.itemId, c]));
  const pillarCounts = queryPillarCounts(db);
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
      (item) => item.totalReviews > 0 && (item.lapses > 0 || item.totalCorrect < item.totalReviews)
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

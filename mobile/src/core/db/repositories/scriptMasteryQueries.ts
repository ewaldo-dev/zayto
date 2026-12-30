import { asc, eq } from "drizzle-orm";
import { alphabetLetters, alphabetVowels, srsCards } from "../../../db/schema";
import { isScriptVariantLetter } from "../../../engine/scriptItemKind";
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
  const baseLetters: ScriptCategoryProgress = { learned: 0, mastered: 0, total: 0 };
  const variants: ScriptCategoryProgress = { learned: 0, mastered: 0, total: 0 };
  const vowelProg: ScriptCategoryProgress = { learned: 0, mastered: 0, total: 0 };
  const allItems: ScriptMasteryItem[] = [];

  const addItem = (
    bucket: ScriptCategoryProgress,
    content: Pick<ScriptMasteryItem, "id" | "kind" | "serto" | "sound" | "nameLat">
  ): void => {
    const card = cardById.get(content.id);
    const status = card
      ? deriveMasteryStatus(
          card,
          pillarCounts.get(content.id) ?? 0,
          getSrsItemPolicy(card.itemType, content.kind),
          nowMs
        )
      : "new";
    const isLearned = Boolean(card && card.repetitions >= 1);
    bucket.total += 1;
    if (isLearned) bucket.learned += 1;
    if (status === "mastered") bucket.mastered += 1;

    const totalReviews = card?.totalReviews ?? 0;
    const totalCorrect = card?.totalCorrect ?? 0;
    allItems.push({
      ...content,
      status,
      isLearned,
      lapses: card?.lapses ?? 0,
      totalReviews,
      totalCorrect,
      errorRatePercent:
        totalReviews > 0 ? Math.round(((totalReviews - totalCorrect) / totalReviews) * 100) : 0,
    });
  };

  for (const letter of letters) {
    const isVariant = isScriptVariantLetter(letter);
    addItem(isVariant ? variants : baseLetters, {
      id: letter.id,
      kind: isVariant ? "variant" : "base_letter",
      serto: letter.sertoIsolated,
      sound: letter.latinChar,
      nameLat: letter.nameLat,
    });
  }
  for (const vowel of vowels) {
    addItem(vowelProg, {
      id: vowel.id,
      kind: "vowel",
      serto: vowel.symbolSerto,
      sound: vowel.latinValue,
      nameLat: vowel.nameLat,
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

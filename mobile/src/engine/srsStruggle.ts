/** A past mistake is worked off after this many correct answers in a row. */
export const STRUGGLE_EXIT_STREAK = 3;

/** Card fields that decide how much trouble an item still gives; null without a card. */
export interface StruggleSignals {
  lapses: number | null;
  totalReviews: number | null;
  totalCorrect: number | null;
  correctStreak: number | null;
  difficulty: number | null;
}

/** JS twin of `STRUGGLE_WORD_WHERE`: a past mistake that the learner has not worked off yet. */
export function isStruggling(card: StruggleSignals): boolean {
  const hasMistake = (card.lapses ?? 0) > 0 || (card.totalCorrect ?? 0) < (card.totalReviews ?? 0);
  return hasMistake && (card.correctStreak ?? 0) < STRUGGLE_EXIT_STREAK;
}

/** Struggling items first: shortest streak, then highest difficulty. All others are equal. */
export function compareStruggle(a: StruggleSignals, b: StruggleSignals): number {
  const isStrugglingA = isStruggling(a);
  const isStrugglingB = isStruggling(b);
  if (isStrugglingA !== isStrugglingB) return isStrugglingA ? -1 : 1;
  if (!isStrugglingA) return 0;
  return (
    (a.correctStreak ?? 0) - (b.correctStreak ?? 0) || (b.difficulty ?? 0) - (a.difficulty ?? 0)
  );
}

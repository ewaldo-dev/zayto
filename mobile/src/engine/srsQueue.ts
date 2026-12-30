import { forgettingRate, FSRS5, retrievability } from "./fsrs5";

export interface QueueCandidate {
  itemId: string;
  /** 1 = core phrases, 2 = standard, 3 = phonetic examples. */
  priorityTier: number;
  stability: number;
  elapsedDays: number;
}

/** Share of a round kept for the most forgotten items, so a backlog never starves. */
const BACKLOG_SHARE = 0.2;

function countBacklogSlots(limit: number): number {
  return limit < 2 ? 0 : Math.max(1, Math.round(limit * BACKLOG_SHARE));
}

/**
 * Picks the items for one round. Most places go by tier and then to the item that loses the most
 * recall chance per day. Such an ordering keeps passing over long forgotten items, whose curve is
 * flat, so a fixed share is reserved for the lowest recall chance in any tier.
 */
export function selectDueItems<T extends QueueCandidate>(due: readonly T[], limit: number): T[] {
  if (limit <= 0) return [];
  const ranked = due
    .map((item) => {
      const isUsable = Number.isFinite(item.stability) && item.stability > 0;
      const stability = isUsable ? item.stability : FSRS5.minStability;
      return {
        item,
        rate: forgettingRate(item.elapsedDays, stability),
        recall: retrievability(item.elapsedDays, stability),
      };
    })
    .sort(
      (a, b) =>
        a.item.priorityTier - b.item.priorityTier ||
        b.rate - a.rate ||
        a.item.itemId.localeCompare(b.item.itemId)
    );
  if (ranked.length <= limit) return ranked.map(({ item }) => item);

  const selected = new Set(
    [...ranked].sort((a, b) => a.recall - b.recall).slice(0, countBacklogSlots(limit))
  );
  for (const candidate of ranked) {
    if (selected.size >= limit) break;
    selected.add(candidate);
  }
  return ranked.filter((candidate) => selected.has(candidate)).map(({ item }) => item);
}

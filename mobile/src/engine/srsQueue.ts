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

function usableStability({ stability }: QueueCandidate): number {
  return Number.isFinite(stability) && stability > 0 ? stability : FSRS5.minStability;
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
      const stability = usableStability(item);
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

/** Expected number of forgotten items: the summed chance that each one is not recalled now. */
export function sumForgettingLoad(items: readonly QueueCandidate[]): number {
  return items.reduce(
    (load, item) => load + 1 - retrievability(item.elapsedDays, usableStability(item)),
    0
  );
}

export interface EarlyPracticeCandidate extends QueueCandidate {
  isAnsweredToday: boolean;
}

/**
 * Picks items for practice ahead of schedule: the lowest recall chance first. Items answered
 * today only fill places that are left, so a next round brings other items.
 */
export function selectEarlyPracticeItems<T extends EarlyPracticeCandidate>(
  items: readonly T[],
  limit: number
): T[] {
  return items
    .map((item) => ({ item, recall: retrievability(item.elapsedDays, usableStability(item)) }))
    .sort(
      (a, b) =>
        Number(a.item.isAnsweredToday) - Number(b.item.isAnsweredToday) ||
        a.recall - b.recall ||
        a.item.priorityTier - b.item.priorityTier ||
        a.item.itemId.localeCompare(b.item.itemId)
    )
    .slice(0, Math.max(0, limit))
    .map(({ item }) => item);
}

/**
 * Spreads related items (sharing any group key) over a round, without changing which items it
 * holds. Takes the first item that differs from the previous one and still leaves enough others
 * to separate the rest. When a round has too little variety, related items may stay together.
 */
export function interleaveByGroup<T>(
  items: readonly T[],
  getGroupKeys: (item: T) => readonly string[]
): T[] {
  const remaining = items.map((item) => ({ item, keys: getGroupKeys(item) }));
  const result: T[] = [];
  let previousKeys: readonly string[] = [];

  const canSeparateRestAfter = (picked: (typeof remaining)[number]): boolean => {
    const rest = remaining.filter((entry) => entry !== picked);
    const counts = new Map<string, number>();
    for (const key of rest.flatMap(({ keys }) => keys)) counts.set(key, (counts.get(key) ?? 0) + 1);
    return [...counts].every(([key, count]) => {
      const places = picked.keys.includes(key) ? rest.length / 2 : (rest.length + 1) / 2;
      return count <= Math.floor(places);
    });
  };

  while (remaining.length > 0) {
    const unrelated = remaining.filter(({ keys }) => !keys.some((k) => previousKeys.includes(k)));
    const next = unrelated.find(canSeparateRestAfter) ?? unrelated[0] ?? remaining[0];
    remaining.splice(remaining.indexOf(next), 1);
    result.push(next.item);
    previousKeys = next.keys;
  }
  return result;
}

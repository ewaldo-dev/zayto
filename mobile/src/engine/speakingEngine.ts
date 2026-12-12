import { SpeakingItemRecord, SpeakingMode } from "../core/db/repositories";
import { ARTICULATION_CHECK_BY_ORDER } from "../features/alphabet/engine/scriptPronunciationMeta";

export type SpeakingCompletionOutcome = "confident" | "needs_practice" | "deferred";

/**
 * Single source of truth for honest speaking XP across both alphabet and vocabulary flows.
 */
export function resolveSpeakingOutcomeXp(outcome: SpeakingCompletionOutcome): number {
  if (outcome === "confident") return 5;
  if (outcome === "needs_practice") return 3;
  return 0;
}

/**
 * Deterministic priority tuple for adaptive speaking selection:
 * pinned > needs_practice > deferred > unspoken > oldest confident.
 */
export function getSpeakingPriorityRank(
  state: SpeakingItemRecord | undefined,
  tieBreaker: number
): [number, number, number] {
  if (state?.pinned) return [0, tieBreaker, state.lastPracticedAt ?? 0];
  if (state?.status === "needs_practice") return [1, tieBreaker, state.lastPracticedAt ?? 0];
  if (state?.deferred) return [2, tieBreaker, state.lastPracticedAt ?? 0];
  if (!state || state.status === "unspoken") return [3, tieBreaker, 0];
  return [4, state.lastPracticedAt ?? 0, tieBreaker];
}

/**
 * Domain-agnostic adaptive selector choosing which items in a lesson round should receive
 * speaking prompts based on speakingMode ("silent" | "focus" | "all") and persisted states.
 */
export function selectSpeakingTargets<T>(params: {
  candidates: readonly T[];
  getId: (item: T) => string;
  mode: SpeakingMode;
  states: Readonly<Record<string, SpeakingItemRecord>>;
  maxFocusCount: number;
  getTieBreaker?: (item: T, index: number) => number;
}): Set<string> {
  const { candidates, getId, mode, states, maxFocusCount, getTieBreaker } = params;

  if (mode === "silent" || candidates.length === 0) {
    return new Set();
  }
  if (mode === "all") {
    return new Set(candidates.map(getId));
  }

  const ranked = candidates.map((item, idx) => {
    const id = getId(item);
    const tie = getTieBreaker ? getTieBreaker(item, idx) : 100 + idx;
    return {
      id,
      idx,
      rank: getSpeakingPriorityRank(states[id], tie),
    };
  });

  ranked.sort((a, b) => {
    for (let i = 0; i < 3; i++) {
      if (a.rank[i] !== b.rank[i]) return a.rank[i] - b.rank[i];
    }
    return a.idx - b.idx;
  });

  return new Set(ranked.slice(0, Math.max(0, maxFocusCount)).map((entry) => entry.id));
}

/**
 * Domain-agnostic catch-up queue selector prioritizing deferred > pinned > needs_practice > unspoken.
 */
export function selectCatchUpCandidates<T>(params: {
  candidates: readonly T[];
  getId: (item: T) => string;
  states: Readonly<Record<string, SpeakingItemRecord>>;
  maxCount?: number;
}): T[] {
  const { candidates, getId, states, maxCount = 6 } = params;

  const tierFor = (state: SpeakingItemRecord | undefined): number => {
    if (state?.deferred) return 0;
    if (state?.pinned) return 1;
    if (state?.status === "needs_practice") return 2;
    if (!state || state.status === "unspoken") return 3;
    return 4;
  };

  const ranked = candidates
    .map((item, seq) => {
      const state = states[getId(item)];
      return {
        item,
        seq,
        tier: tierFor(state),
        lastAt: state?.lastPracticedAt ?? 0,
      };
    })
    .filter((entry) => entry.tier < 4)
    .sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier;
      if (a.lastAt !== b.lastAt) return a.lastAt - b.lastAt;
      return a.seq - b.seq;
    });

  if (ranked.length > 0) {
    return ranked.slice(0, Math.max(0, maxCount)).map((entry) => entry.item);
  }
  return candidates.slice(0, Math.min(Math.max(0, maxCount), candidates.length));
}

const WORD_PHONEME_ORDER_MATCHERS: readonly { pattern: RegExp; orderSyriac: number }[] = [
  { pattern: /[cʕ]/i, orderSyriac: 22 },
  { pattern: /ḥ/i, orderSyriac: 13 },
  { pattern: /q/i, orderSyriac: 26 },
  { pattern: /ṭ/i, orderSyriac: 14 },
  { pattern: /ṣ/i, orderSyriac: 25 },
  { pattern: /ġ/i, orderSyriac: 5 },
  { pattern: /ḏ/i, orderSyriac: 8 },
  { pattern: /ṯ/i, orderSyriac: 31 },
  { pattern: /x/i, orderSyriac: 17 },
];

/**
 * Automatically derives a warm Dutch listening tip for any Surayt vocabulary word
 * containing distinctive non-Dutch phonemes by reusing alphabet articulation metadata.
 */
export function extractWordPhoneticTipNl(suraytLat: string): string | null {
  if (!suraytLat) return null;
  for (const matcher of WORD_PHONEME_ORDER_MATCHERS) {
    if (matcher.pattern.test(suraytLat)) {
      return ARTICULATION_CHECK_BY_ORDER[matcher.orderSyriac] ?? null;
    }
  }
  return null;
}

import type { LearningPathDefinition } from "./learningPathDefinition";

/** A phase counts as known from this share of its cards that were already on the old path. */
const KNOWN_PHASE_PERCENT = 60;

const ORIGINS = ["onboarding", "transition", "chosen"] as const;
export type StartPointOrigin = (typeof ORIGINS)[number];

/** Where the learner starts on the learning path (ADR-029). Nothing before it holds them back. */
export interface LearningStartPoint {
  /** Id of the phase that the learner starts with. */
  phase: number;
  /** Id of the phase that the app advised, which stays a choice after the learner picks another. */
  advice: number;
  origin: StartPointOrigin;
  /** The learner still has to see that the path was renewed. */
  noticePending: boolean;
}

export interface StartAdviceInput {
  wordIdsByPhase: ReadonlyMap<number, Iterable<string>>;
  /** Cards that were on the old path. The others are new to everyone and do not count. */
  previousWordIds: ReadonlySet<string>;
  knownWordIds: ReadonlySet<string>;
}

/** The first phase with new material, or the start of the last part when everything is known. */
export function adviseStartPhase(
  path: LearningPathDefinition,
  { wordIdsByPhase, previousWordIds, knownWordIds }: StartAdviceInput
): number {
  const firstUnknown = path.phases.find(({ id }) => {
    const cards = [...new Set(wordIdsByPhase.get(id) ?? [])].filter((wordId) =>
      previousWordIds.has(wordId)
    );
    const known = cards.filter((wordId) => knownWordIds.has(wordId)).length;
    return cards.length === 0 || known * 100 < cards.length * KNOWN_PHASE_PERCENT;
  });
  return firstUnknown?.id ?? path.parts[path.parts.length - 1].phaseIds[0];
}

/**
 * The stored start point, or null when it is missing or does not fit this path. A path that
 * follows on no other path has none, so nothing can be taken over before its learners move.
 */
export function parseLearningStartPoint(
  raw: string | undefined,
  path: LearningPathDefinition
): LearningStartPoint | null {
  if (path.previousPath === null || raw === undefined) return null;
  let value: Partial<Record<keyof LearningStartPoint, unknown>> | null;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  const phase = path.phases.find(({ id }) => id === value?.phase)?.id;
  const advice = path.phases.find(({ id }) => id === value?.advice)?.id;
  const origin = ORIGINS.find((known) => known === value?.origin);
  const noticePending = value?.noticePending;
  if (phase === undefined || advice === undefined || origin === undefined) return null;
  return typeof noticePending === "boolean" ? { phase, advice, origin, noticePending } : null;
}

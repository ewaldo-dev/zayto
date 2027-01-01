/**
 * Ordinary lessons check words of skipped chapters (ADR-025). A word counts as known only after two
 * correct answers on different days: the first one is kept here and never reaches its SRS card, so
 * one lucky guess proves nothing. A mistake is booked at once.
 */
export const MAX_SKIPPED_CHECK_WORDS = 2;
const RECOMMEND_MIN_WRONG = 3;

export interface SkippedCheckState {
  /** Word id to the local day of its first correct answer. */
  pending: Record<string, string>;
  /** Every checked word with the chapter it was checked for. */
  checked: Record<string, { lessonId: string; wrong: boolean }>;
  /** Chapters whose recommendation was shown on a lesson summary. */
  announced: string[];
}

export const EMPTY_SKIPPED_CHECK_STATE: SkippedCheckState = {
  pending: {},
  checked: {},
  announced: [],
};

export interface SkippedCheckCandidate {
  wordId: string;
  lessonId: string;
  lessonOrder: number;
  priorityTier: number;
}

export interface CheckAnswer {
  wordId: string;
  lessonId: string;
  isCorrect: boolean;
  todayIso: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseSkippedCheckState(raw: string | undefined): SkippedCheckState {
  let value: unknown = null;
  try {
    value = JSON.parse(raw ?? "null");
  } catch {}
  if (!isRecord(value)) return EMPTY_SKIPPED_CHECK_STATE;

  const pending: Record<string, string> = {};
  if (isRecord(value.pending)) {
    for (const [wordId, dayIso] of Object.entries(value.pending)) {
      if (typeof dayIso === "string") pending[wordId] = dayIso;
    }
  }

  const checked: Record<string, { lessonId: string; wrong: boolean }> = {};
  if (isRecord(value.checked)) {
    for (const [wordId, entry] of Object.entries(value.checked)) {
      if (
        isRecord(entry) &&
        typeof entry.lessonId === "string" &&
        typeof entry.wrong === "boolean"
      ) {
        checked[wordId] = { lessonId: entry.lessonId, wrong: entry.wrong };
      }
    }
  }

  const announced = Array.isArray(value.announced)
    ? value.announced.filter((id): id is string => typeof id === "string")
    : [];

  return { pending, checked, announced };
}

function countWrongByLesson(state: SkippedCheckState): Map<string, number> {
  const wrongByLesson = new Map<string, number>();
  for (const { lessonId, wrong } of Object.values(state.checked)) {
    if (wrong) wrongByLesson.set(lessonId, (wrongByLesson.get(lessonId) ?? 0) + 1);
  }
  return wrongByLesson;
}

/**
 * Open confirmations of earlier days come first, then core words, then the chapter with the most
 * mistakes, then path order. `candidates` only holds words without an answered card.
 */
export function selectSkippedCheckWords<T extends SkippedCheckCandidate>(
  candidates: readonly T[],
  state: SkippedCheckState,
  todayIso: string,
  limit = MAX_SKIPPED_CHECK_WORDS
): (T & { isConfirmation: boolean })[] {
  const wrongByLesson = countWrongByLesson(state);
  const confirmations = candidates
    .filter(({ wordId }) => (state.pending[wordId] ?? todayIso) < todayIso)
    .sort((a, b) => state.pending[a.wordId].localeCompare(state.pending[b.wordId]));
  const fresh = candidates
    .filter(({ wordId }) => !(wordId in state.pending))
    .sort(
      (a, b) =>
        a.priorityTier - b.priorityTier ||
        (wrongByLesson.get(b.lessonId) ?? 0) - (wrongByLesson.get(a.lessonId) ?? 0) ||
        a.lessonOrder - b.lessonOrder
    );
  return [
    ...confirmations.map((word) => ({ ...word, isConfirmation: true })),
    ...fresh.map((word) => ({ ...word, isConfirmation: false })),
  ].slice(0, limit);
}

/** `shouldBook` says whether this answer goes to the SRS card like any other answer. */
export function applyCheckAnswer(
  state: SkippedCheckState,
  { wordId, lessonId, isCorrect, todayIso }: CheckAnswer
): { state: SkippedCheckState; shouldBook: boolean } {
  const isConfirmation = wordId in state.pending;
  const pending = { ...state.pending };
  delete pending[wordId];
  if (isCorrect && !isConfirmation) pending[wordId] = todayIso;
  return {
    state: {
      ...state,
      pending,
      checked: { ...state.checked, [wordId]: { lessonId, wrong: !isCorrect } },
    },
    shouldBook: isConfirmation || !isCorrect,
  };
}

/** Chapters with many mistakes: at least three, and at least half of their checked words. */
export function findRecommendedLessonIds(state: SkippedCheckState): string[] {
  const totalByLesson = new Map<string, number>();
  for (const { lessonId } of Object.values(state.checked)) {
    totalByLesson.set(lessonId, (totalByLesson.get(lessonId) ?? 0) + 1);
  }
  return [...countWrongByLesson(state)]
    .filter(
      ([lessonId, wrong]) =>
        wrong >= RECOMMEND_MIN_WRONG && wrong * 2 >= (totalByLesson.get(lessonId) ?? 0)
    )
    .map(([lessonId]) => lessonId);
}

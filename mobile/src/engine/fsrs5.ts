/**
 * FSRS-5 memory model (difficulty, stability, retrievability) without short-term scheduling.
 * Reference: https://github.com/open-spaced-repetition/ts-fsrs/tree/v4.7.1
 */
export type FsrsGrade = 1 | 2 | 3 | 4; // 1 = Again, 2 = Hard, 3 = Good, 4 = Easy

export interface MemoryState {
  /** Days until the recall chance drops to 90%. */
  stability: number;
  /** 1 (easy) to 10 (hard). */
  difficulty: number;
}

export const FSRS5 = {
  weights: [
    0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925,
    1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
  ],
  decay: -0.5,
  factor: 19 / 81,
  minStability: 0.01,
  maxStability: 36500,
} as const;

const W = FSRS5.weights;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clampStability(stability: number): number {
  return clamp(stability, FSRS5.minStability, FSRS5.maxStability);
}

function initialDifficulty(grade: FsrsGrade): number {
  return clamp(W[4] - Math.exp(W[5] * (grade - 1)) + 1, 1, 10);
}

function nextDifficulty(difficulty: number, grade: FsrsGrade): number {
  const damped = difficulty - (W[6] * (grade - 3) * (10 - difficulty)) / 9;
  return clamp(W[7] * initialDifficulty(4) + (1 - W[7]) * damped, 1, 10);
}

/** Decay base (1 + F * t / S); negative or invalid elapsed time counts as zero. */
function decayBase(elapsedDays: number, stability: number): number {
  const elapsed = elapsedDays > 0 ? elapsedDays : 0;
  return 1 + (FSRS5.factor * elapsed) / stability;
}

export function initialMemory(grade: FsrsGrade): MemoryState {
  return { stability: W[grade - 1], difficulty: initialDifficulty(grade) };
}

/** Chance (0-1) that the item is still remembered after `elapsedDays`. */
export function retrievability(elapsedDays: number, stability: number): number {
  return decayBase(elapsedDays, stability) ** FSRS5.decay;
}

/** Recall chance lost per day at this moment: abs(dR/dt). */
export function forgettingRate(elapsedDays: number, stability: number): number {
  const slope = (-FSRS5.decay * FSRS5.factor) / stability;
  return slope * decayBase(elapsedDays, stability) ** (FSRS5.decay - 1);
}

export function nextMemory(
  memory: MemoryState,
  elapsedDays: number,
  grade: FsrsGrade
): MemoryState {
  const { stability, difficulty } = memory;
  const forgotten = 1 - retrievability(elapsedDays, stability);

  let nextStability: number;
  if (grade === 1) {
    const afterLapse =
      W[11] * difficulty ** -W[12] * ((stability + 1) ** W[13] - 1) * Math.exp(W[14] * forgotten);
    nextStability = Math.min(stability, afterLapse);
  } else {
    const gradeFactor = grade === 2 ? W[15] : grade === 4 ? W[16] : 1;
    const growth =
      Math.exp(W[8]) *
      (11 - difficulty) *
      stability ** -W[9] *
      (Math.exp(W[10] * forgotten) - 1) *
      gradeFactor;
    nextStability = stability * (1 + growth);
  }

  return {
    stability: clampStability(nextStability),
    difficulty: nextDifficulty(difficulty, grade),
  };
}

/** Update for voluntary extra practice on the day the item was already reviewed. */
export function sameDayMemory(memory: MemoryState, grade: FsrsGrade): MemoryState {
  return {
    stability: clampStability(memory.stability * Math.exp(W[17] * (grade - 3 + W[18]))),
    difficulty: nextDifficulty(memory.difficulty, grade),
  };
}

/** Whole days until the recall chance drops to `retention`, between 1 and `maxDays`. */
export function intervalForRetention(
  stability: number,
  retention: number,
  maxDays: number
): number {
  const days = (stability / FSRS5.factor) * (retention ** (1 / FSRS5.decay) - 1);
  return clamp(Math.round(days), 1, maxDays);
}

/** Inverse of `intervalForRetention`, without rounding or bounds. */
export function stabilityForInterval(intervalDays: number, retention: number): number {
  return (intervalDays * FSRS5.factor) / (retention ** (1 / FSRS5.decay) - 1);
}

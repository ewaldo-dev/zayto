import type { StreakHapticKind } from "../../../core/utils/hapticsUtils";
import type { StreakMomentKind } from "./streakMomentModel";

export interface TimedStreakCue {
  /** Time in ms on the clock of the animation. */
  at: number;
  cue: StreakHapticKind;
}

/** A later pulse no longer belongs to what the learner sees. */
const MAX_LATE_MS = 80;

const DAILY_SCORE: TimedStreakCue[] = [
  { at: 750, cue: "leaf" },
  { at: 1450, cue: "check" },
];
const FULL_SCORE: TimedStreakCue[] = [
  { at: 1580, cue: "leaf" },
  { at: 2500, cue: "check" },
];
const MILESTONE_SCORE: TimedStreakCue[] = [...FULL_SCORE, { at: 2850, cue: "milestone" }];

/** One pulse for the opening leaf, the check of today, and the landing after a milestone. */
export function resolveStreakHapticScore(kind: StreakMomentKind): TimedStreakCue[] {
  if (kind === "daily") return DAILY_SCORE;
  return kind === "milestone" ? MILESTONE_SCORE : FULL_SCORE;
}

/** The one pulse when the learner prefers less motion and sees the end pose at once. */
export function resolveStillCue(kind: StreakMomentKind): StreakHapticKind {
  return kind === "milestone" ? "milestone" : "check";
}

/** The newest cue between two frames, unless the screen stalled and it comes too late. */
export function takeDueCue(
  score: readonly TimedStreakCue[],
  previousMs: number | null,
  currentMs: number
): StreakHapticKind | null {
  "worklet";
  if (previousMs === null) return null;
  for (let index = score.length - 1; index >= 0; index -= 1) {
    const { at, cue } = score[index];
    if (previousMs < at && at <= currentMs) return currentMs - at <= MAX_LATE_MS ? cue : null;
  }
  return null;
}

export type CorrectCue = "correct-1" | "correct-2" | "correct-3" | "correct-4";
export type FeedbackCue = CorrectCue | "wrong" | "complete" | "level-up";

/** Lengths of the files in assets/sounds, written by scripts/generate-feedback-sounds.py. */
export const FEEDBACK_CUE_DURATION_MS: Record<FeedbackCue, number> = {
  "correct-1": 180,
  "correct-2": 180,
  "correct-3": 180,
  "correct-4": 180,
  wrong: 70,
  complete: 420,
  "level-up": 700,
};

/** The tone rises slowly with the number of correct answers in a row, counted from 1. */
export function resolveCorrectCue(correctInARow: number): CorrectCue {
  if (correctInARow >= 8) return "correct-4";
  if (correctInARow >= 5) return "correct-3";
  if (correctInARow >= 3) return "correct-2";
  return "correct-1";
}

interface CueConditions {
  soundEffects: boolean;
  silentMode: boolean;
  voiceActive: boolean;
}

export function canPlayCue({ soundEffects, silentMode, voiceActive }: CueConditions): boolean {
  return soundEffects && !silentMode && !voiceActive;
}

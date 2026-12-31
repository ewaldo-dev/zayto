export type CorrectCue = "correct-1" | "correct-2" | "correct-3" | "correct-4";
export type CompletionCue = "completion-1" | "completion-2" | "completion-3" | "completion-4";
export type FeedbackCue = CorrectCue | CompletionCue | "wrong" | "complete" | "level-up";

/** Audible lengths of the files in assets/sounds. Short files end with silence, for Android. */
export const FEEDBACK_CUE_DURATION_MS: Record<FeedbackCue, number> = {
  "correct-1": 420,
  "correct-2": 420,
  "correct-3": 420,
  "correct-4": 420,
  "completion-1": 320,
  "completion-2": 320,
  "completion-3": 320,
  "completion-4": 320,
  wrong: 260,
  complete: 1000,
  "level-up": 1500,
};

/** How long a voice lets a cue sound. After this only the tail is left, which it fades out. */
export const FEEDBACK_CUE_VOICE_WAIT_MS: Record<FeedbackCue, number> = {
  "correct-1": 140,
  "correct-2": 140,
  "correct-3": 140,
  "correct-4": 140,
  "completion-1": 140,
  "completion-2": 140,
  "completion-3": 140,
  "completion-4": 140,
  wrong: 60,
  complete: 380,
  "level-up": 600,
};

/** The tone rises slowly with the number of correct answers in a row, counted from 1. */
export function resolveCorrectCue(correctInARow: number): CorrectCue {
  if (correctInARow >= 8) return "correct-4";
  if (correctInARow >= 5) return "correct-3";
  if (correctInARow >= 3) return "correct-2";
  return "correct-1";
}

/** Steps the app did not judge climb a phrase of four notes, then start a new one. */
export function resolveCompletionCue(completedSteps: number): CompletionCue {
  const phrase = ["completion-1", "completion-2", "completion-3", "completion-4"] as const;
  return phrase[(completedSteps - 1) % phrase.length];
}

interface CueConditions {
  soundEffects: boolean;
  silentMode: boolean;
  voiceActive: boolean;
}

export function canPlayCue({ soundEffects, silentMode, voiceActive }: CueConditions): boolean {
  return soundEffects && !silentMode && !voiceActive;
}

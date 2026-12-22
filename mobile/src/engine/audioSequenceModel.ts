import type { AudioPlaybackStatus } from "./audio";

export type SequenceToggleAction =
  | { type: "pause" }
  | { type: "stop_loading" }
  | { type: "resume_exact" }
  | { type: "play_from_index"; index: number };

export interface SequenceToggleInput {
  isAutoPlaying: boolean;
  audioStatus: AudioPlaybackStatus;
  activeAudioItemId: string | null;
  pausedIndex: number | null;
  pausedItemId: string | null;
  fallbackStartIndex: number;
  itemCount: number;
}

/**
 * Pure decision helper for sequential "Play All / Pause / Resume" controls shared
 * by Chapter Story Mode and Naslag Qëryono reading screens.
 */
export function resolveSequenceToggleAction(input: SequenceToggleInput): SequenceToggleAction {
  const {
    isAutoPlaying,
    audioStatus,
    activeAudioItemId,
    pausedIndex,
    pausedItemId,
    fallbackStartIndex,
    itemCount,
  } = input;

  if (isAutoPlaying) {
    if (audioStatus === "loading") {
      return { type: "stop_loading" };
    }
    return { type: "pause" };
  }

  if (
    pausedIndex !== null &&
    pausedIndex >= 0 &&
    pausedIndex < itemCount &&
    pausedItemId !== null &&
    audioStatus === "paused" &&
    activeAudioItemId === pausedItemId
  ) {
    return { type: "resume_exact" };
  }

  if (pausedIndex !== null && pausedIndex >= 0 && pausedIndex < itemCount) {
    return { type: "play_from_index", index: pausedIndex };
  }

  const safeFallback =
    fallbackStartIndex >= 0 && fallbackStartIndex < itemCount ? fallbackStartIndex : 0;
  return { type: "play_from_index", index: safeFallback };
}

export type SingleItemToggleAction = "pause" | "stop_loading" | "resume_exact" | "play_fresh";

export interface SingleItemToggleInput {
  targetItemId: string;
  activeAudioItemId: string | null;
  audioStatus: AudioPlaybackStatus;
}

/**
 * Pure decision helper for toggling an individual sentence or paragraph card.
 * Keeps pause/resume exact on the active clip and starts fresh on any other item.
 */
export function resolveSingleItemToggleAction(
  input: SingleItemToggleInput
): SingleItemToggleAction {
  const { targetItemId, activeAudioItemId, audioStatus } = input;
  if (activeAudioItemId !== targetItemId) {
    return "play_fresh";
  }
  if (audioStatus === "playing") return "pause";
  if (audioStatus === "loading") return "stop_loading";
  if (audioStatus === "paused") return "resume_exact";
  return "play_fresh";
}

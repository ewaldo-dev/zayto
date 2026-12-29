import type { AudioPlaybackSnapshot, AudioPlaybackStatus } from "./audio";

export interface AudioPlayableLike {
  audioUrl?: string | null;
  audioAltUrl?: string | null;
}

export interface AudioSequenceItem extends AudioPlayableLike {
  itemId: string;
  audioUrl: string | null | undefined;
}

export type AudioItemStartMode = "fresh" | "resume";

export interface UseAudioSequencePlayerOptions {
  items: readonly AudioSequenceItem[];
  /** Identity of the current sequence (story, reading text). Changing it stops audio. */
  resetKey?: string | null;
  initialRate?: number;
  /** Persists a rate change; the hook already applied it to the audio engine. */
  onRateChange?: (rate: number) => void;
  /** Domain side effects when an item starts or resumes: scrolling, paging, indicator state. */
  onItemStart?: (index: number, mode: AudioItemStartMode, autoAdvance: boolean) => void;
  /** Called when auto-advance ran out of playable items after the last clip finished. */
  onSequenceEnd?: () => void;
}

export interface AudioSequencePlayer {
  playbackSnapshot: AudioPlaybackSnapshot;
  activeIdx: number | null;
  pausedIdx: number | null;
  isAutoPlaying: boolean;
  rate: number;
  /** Toggles one item. Auto-advance after finishing only when `autoAdvance` is true. */
  toggleSingle: (index: number, autoAdvance?: boolean) => void;
  /** Play all / pause / resume with auto-advance. */
  toggleSequence: () => void;
  /** Pauses this sequence's playing clip; returns the paused index or null. */
  pauseActive: () => number | null;
  toggleRate: () => void;
  stopPreview: () => void;
  stop: () => void;
}

/**
 * Returns normalized primary and fallback URLs (trimmed, or null when empty).
 */
export function resolvePlayableAudioUrls(item: AudioPlayableLike | null | undefined): {
  primaryUrl: string | null;
  altUrl: string | null;
} {
  return {
    primaryUrl: item?.audioUrl?.trim() || null,
    altUrl: item?.audioAltUrl?.trim() || null,
  };
}

/**
 * Returns true when an item has either a non-empty primary or fallback audio URL.
 */
export function hasPlayableAudio(item: AudioPlayableLike | null | undefined): boolean {
  const { primaryUrl, altUrl } = resolvePlayableAudioUrls(item);
  return Boolean(primaryUrl || altUrl);
}

/**
 * Finds the next index after `afterIndex` with playable primary or fallback audio.
 */
export function findNextPlayableAudioIndex(
  items: readonly AudioPlayableLike[],
  afterIndex: number
): number | null {
  for (let i = afterIndex + 1; i < items.length; i += 1) {
    if (hasPlayableAudio(items[i])) return i;
  }
  return null;
}

export type SequenceToggleAction =
  | { type: "pause" }
  | { type: "stop_loading" }
  | { type: "continue_playing"; index: number }
  | { type: "resume_exact" }
  | { type: "play_from_index"; index: number };

export interface SequenceToggleInput {
  isAutoPlaying: boolean;
  audioStatus: AudioPlaybackStatus;
  activeAudioItemId: string | null;
  activeIndex?: number | null;
  activeItemId?: string | null;
  pausedIndex: number | null;
  pausedItemId: string | null;
  fallbackStartIndex: number;
  itemCount: number;
}

/**
 * Pure decision helper for sequential "Play All / Pause / Resume" controls used
 * by Chapter Story Mode.
 */
export function resolveSequenceToggleAction(input: SequenceToggleInput): SequenceToggleAction {
  const {
    isAutoPlaying,
    audioStatus,
    activeAudioItemId,
    activeIndex = null,
    activeItemId = null,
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
    activeIndex !== null &&
    activeIndex >= 0 &&
    activeIndex < itemCount &&
    activeItemId !== null &&
    audioStatus === "playing" &&
    activeAudioItemId === activeItemId
  ) {
    return { type: "continue_playing", index: activeIndex };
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

export interface ExternalPlaybackSyncInput {
  itemCount: number;
  activeIndex: number | null;
  activeItemId: string | null;
  pausedIndex: number | null;
  pausedItemId: string | null;
  audioStatus: AudioPlaybackStatus;
  activeAudioItemId: string | null;
  errorItemId: string | null;
}

export interface ExternalPlaybackSyncResult {
  stopOrphaned: boolean;
  clearPaused: boolean;
  clearActive: boolean;
}

/**
 * Pure sync helper deciding whether external playback transitions or a shrinking
 * item list should clear local paused/active sequence indices or stop orphaned audio.
 */
export function resolveExternalPlaybackSync(
  input: ExternalPlaybackSyncInput
): ExternalPlaybackSyncResult {
  const {
    itemCount,
    activeIndex,
    activeItemId,
    pausedIndex,
    pausedItemId,
    audioStatus,
    activeAudioItemId,
    errorItemId,
  } = input;

  const isActiveOob = activeIndex !== null && activeIndex >= itemCount;
  const isPausedOob = pausedIndex !== null && pausedIndex >= itemCount;
  if (isActiveOob || isPausedOob) {
    return { stopOrphaned: true, clearPaused: true, clearActive: true };
  }

  let clearPaused = false;
  if (pausedIndex !== null) {
    const isPausedError = audioStatus === "error" && errorItemId === pausedItemId;
    clearPaused = activeAudioItemId !== pausedItemId || audioStatus === "idle" || isPausedError;
  }

  let clearActive = false;
  if (activeIndex !== null) {
    // Any error ends the main player, also when another item took over and failed.
    clearActive =
      audioStatus === "idle" ||
      audioStatus === "error" ||
      (activeAudioItemId !== null && activeAudioItemId !== activeItemId);
  }

  return { stopOrphaned: false, clearPaused, clearActive };
}

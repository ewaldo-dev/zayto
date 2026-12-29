import { useSyncExternalStore } from "react";
import { AudioPlaybackSnapshot, suraytAudio } from "./audio";

export type AudioItemPlaybackStatus = "idle" | "loading" | "playing" | "error";

/**
 * Subscribes a React component to live pronunciation playback state
 * (active item ID, loading/playing/error status) from SuraytAudioManager.
 */
export function useAudioPlaybackState(): AudioPlaybackSnapshot {
  return useSyncExternalStore(
    suraytAudio.subscribe,
    suraytAudio.getPlaybackState,
    suraytAudio.getPlaybackState
  );
}

/**
 * Subscribes a React component to the playback status of a single `itemId`.
 * Returns a primitive string so `Object.is` prevents re-renders on unaffected rows/cards.
 */
export function useAudioItemPlaybackStatus(
  itemId: string | null | undefined
): AudioItemPlaybackStatus {
  return useSyncExternalStore(
    suraytAudio.subscribe,
    () => {
      if (!itemId) return "idle";
      const state = suraytAudio.getPlaybackState();
      if (state.status === "error" && state.errorItemId === itemId) return "error";
      if (state.activeItemId !== itemId) return "idle";
      if (state.status === "playing" || state.status === "loading") return state.status;
      return "idle";
    },
    () => "idle"
  );
}

export type AudioPlaybackRate = 0.75 | 1;

/**
 * Subscribes to the rate of a single `itemId` while its clip is loading or playing;
 * null when it is idle, paused, or failed.
 */
export function useAudioItemPlaybackRate(
  itemId: string | null | undefined
): AudioPlaybackRate | null {
  return useSyncExternalStore(
    suraytAudio.subscribe,
    () => {
      if (!itemId) return null;
      const state = suraytAudio.getPlaybackState();
      if (state.activeItemId !== itemId) return null;
      if (state.status !== "loading" && state.status !== "playing") return null;
      return suraytAudio.getPlaybackRate() < 1 ? 0.75 : 1;
    },
    () => null
  );
}

function getAudioErrorItemId(): string | null {
  const state = suraytAudio.getPlaybackState();
  return state.status === "error" ? state.errorItemId : null;
}

/** Subscribes to playback errors only, so loading and playing never re-render the caller. */
export function useAudioErrorItemId(): string | null {
  return useSyncExternalStore(suraytAudio.subscribe, getAudioErrorItemId, () => null);
}

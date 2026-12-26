/**
 * Domain-agnostic shadowing prompt contract and pure timing calculators shared
 * between vocabulary speaking steps and Phase 1 script pronunciation steps.
 */

export interface ShadowPrompt {
  id: string;
  audioUrl: string | null;
  audioAltUrl?: string | null;
  /** Minimum hold duration (ms) before a recording is accepted. */
  minRecordMs?: number;
  /** Estimated native clip duration (ms) before playing back the learner clip. */
  nativePlaybackMs?: number;
}

export const DEFAULT_WORD_MIN_RECORD_MS = 300;
export const DEFAULT_LETTER_MIN_RECORD_MS = 160;
export const DEFAULT_WORD_NATIVE_MS = 1350;
export const DEFAULT_LETTER_NATIVE_MS = 1050;
export const NATIVE_PLAYBACK_FALLBACK_MS = 15_000;

/**
 * Resolves the minimum valid hold duration for a prompt.
 */
export function resolveMinRecordMs(prompt: ShadowPrompt): number {
  if (typeof prompt.minRecordMs === "number" && prompt.minRecordMs >= 100) {
    return prompt.minRecordMs;
  }
  return DEFAULT_WORD_MIN_RECORD_MS;
}

/**
 * Resolves the native playback window (ms) before switching to the user clip.
 */
export function resolveNativePlaybackMs(prompt: ShadowPrompt): number {
  if (typeof prompt.nativePlaybackMs === "number" && prompt.nativePlaybackMs >= 500) {
    return prompt.nativePlaybackMs;
  }
  return DEFAULT_WORD_NATIVE_MS;
}

/**
 * Computes a bounded playback window (ms) for the learner's recorded clip
 * based on the actual measured hold duration.
 */
export function computeUserPlaybackMs(recordedDurationMs: number): number {
  const safeDuration = Number.isFinite(recordedDurationMs) ? Math.max(0, recordedDurationMs) : 0;
  return Math.max(850, Math.min(2600, Math.round(safeDuration + 350)));
}

/**
 * Computes a generous safety-net watchdog (ms) for the learner's recorded clip.
 * Normal playback always finishes on the native `didJustFinish` event; this timeout
 * only prevents deadlocks if an OS interruption swallows the completion event.
 */
export function computeUserPlaybackFallbackMs(recordedDurationMs: number): number {
  const safeDuration = Number.isFinite(recordedDurationMs) ? Math.max(0, recordedDurationMs) : 0;
  return Math.max(4000, Math.min(30_000, Math.round(safeDuration + 3000)));
}

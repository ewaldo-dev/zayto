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
}

export const DEFAULT_WORD_MIN_RECORD_MS = 300;
export const DEFAULT_LETTER_MIN_RECORD_MS = 160;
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
 * Computes a generous safety-net watchdog (ms) for the learner's recorded clip.
 * Normal playback always finishes on the native `didJustFinish` event; this timeout
 * only prevents deadlocks if an OS interruption swallows the completion event.
 */
export function computeUserPlaybackFallbackMs(recordedDurationMs: number): number {
  const safeDuration = Number.isFinite(recordedDurationMs) ? Math.max(0, recordedDurationMs) : 0;
  return Math.max(4000, Math.min(30_000, Math.round(safeDuration + 3000)));
}

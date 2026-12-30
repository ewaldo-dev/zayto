/**
 * Keeps feedback cues and voices (spoken Surayt, a recording, the learner's own clip) apart.
 * A cue never starts while a voice is active. A voice waits for the rest of a running cue and
 * calls `stopCue` right before it sounds, because a player may run later than this clock.
 */

interface ActiveCue {
  endsAtMs: number;
  durationMs: number;
  stop: () => void;
}

let activeCue: ActiveCue | null = null;
const activeVoices = new Set<symbol>();

export function setVoiceActive(voice: symbol, active: boolean): void {
  if (active) {
    activeVoices.add(voice);
  } else {
    activeVoices.delete(voice);
  }
}

export function isVoiceActive(): boolean {
  return activeVoices.size > 0;
}

/** Marks the start of a cue and silences the previous one. */
export function beginCue(durationMs: number, stop: () => void): void {
  stopCue();
  activeCue = { endsAtMs: Date.now() + durationMs, durationMs, stop };
}

export function stopCue(): void {
  const cue = activeCue;
  activeCue = null;
  cue?.stop();
}

/** A cue that ended by itself needs no stop. */
export function endCue(stop: () => void): void {
  if (activeCue?.stop === stop) activeCue = null;
}

/** Capped, so a clock that is set back cannot make a voice wait longer than the cue. */
export function getRemainingCueMs(): number {
  if (!activeCue) return 0;
  return Math.min(activeCue.durationMs, Math.max(0, activeCue.endsAtMs - Date.now()));
}

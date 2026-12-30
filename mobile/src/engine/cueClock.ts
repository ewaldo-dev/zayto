/**
 * Keeps feedback cues and voices (spoken Surayt, a recording, the learner's own clip) apart.
 * A cue never starts while a voice is active. A voice waits for `fadeCueForVoice` and calls
 * `stopCue` right before it sounds, because a player may run later than this clock.
 */

interface CueControls {
  durationMs: number;
  /** Time that a voice leaves to the cue before it fades the tail. */
  voiceWaitMs: number;
  stop: () => void;
  setVolume: (volume: number) => void;
}

interface ActiveCue extends CueControls {
  endsAtMs: number;
  fade?: Promise<void>;
}

const FADE_VOLUMES = [0.6, 0.3, 0.1, 0];
const FADE_STEP_MS = 10;
export const CUE_FADE_MS = FADE_VOLUMES.length * FADE_STEP_MS;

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
export function beginCue(controls: CueControls): void {
  stopCue();
  activeCue = { ...controls, endsAtMs: Date.now() + controls.durationMs };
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

/** Capped, so a clock that is set back cannot keep a cue active for longer than it lasts. */
export function getRemainingCueMs(): number {
  if (!activeCue) return 0;
  return Math.min(activeCue.durationMs, Math.max(0, activeCue.endsAtMs - Date.now()));
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function fadeOut(cue: ActiveCue): Promise<void> {
  await wait(Math.max(0, getRemainingCueMs() - (cue.durationMs - cue.voiceWaitMs)));
  for (const volume of FADE_VOLUMES) {
    if (activeCue !== cue) return;
    cue.setVolume(volume);
    await wait(FADE_STEP_MS);
  }
}

/** Resolves when a voice may sound: at once without a cue, else after its core and a short fade. */
export async function fadeCueForVoice(): Promise<void> {
  if (!activeCue || getRemainingCueMs() === 0) return;
  activeCue.fade ??= fadeOut(activeCue);
  await activeCue.fade;
}

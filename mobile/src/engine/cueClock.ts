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
  /** Settles once the cue sounds or is stopped. */
  started: Promise<void>;
  markStarted: () => void;
  fade?: Promise<void>;
}

const FADE_VOLUMES = [0.6, 0.3, 0.1, 0];
const FADE_STEP_MS = 10;
/** Longest time that a voice waits for a player that is slow to start. */
const CUE_START_TIMEOUT_MS = 500;
/** Android reports that a cue plays before the speaker gives sound. */
const OUTPUT_LATENCY_MS = 100;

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

/** Silences the previous cue. The player of the new one may still need time to start. */
export function beginCue(controls: CueControls): void {
  stopCue();
  let markStarted = () => {};
  const started = new Promise<void>((resolve) => {
    markStarted = resolve;
  });
  const endsAtMs = Date.now() + CUE_START_TIMEOUT_MS + controls.durationMs;
  activeCue = { ...controls, endsAtMs, started, markStarted };
}

/** Starts the clock of a cue. A phone can need longer to start a cue than a voice waits for it. */
export function markCueSounding(stop: () => void): void {
  if (activeCue?.stop !== stop) return;
  activeCue.endsAtMs = Date.now() + activeCue.durationMs;
  activeCue.markStarted();
}

export function stopCue(): void {
  const cue = activeCue;
  activeCue = null;
  cue?.markStarted();
  cue?.stop();
}

/** A cue that ended by itself needs no stop. */
export function endCue(stop: () => void): void {
  if (activeCue?.stop !== stop) return;
  activeCue.markStarted();
  activeCue = null;
}

/** Capped, so a clock that is set back cannot keep a cue active for longer than it lasts. */
export function getRemainingCueMs(): number {
  if (!activeCue) return 0;
  return Math.min(activeCue.durationMs, Math.max(0, activeCue.endsAtMs - Date.now()));
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function fadeOut(cue: ActiveCue): Promise<void> {
  await Promise.race([cue.started, wait(CUE_START_TIMEOUT_MS)]);
  const elapsedMs = cue.durationMs - getRemainingCueMs();
  await wait(Math.max(0, cue.voiceWaitMs + OUTPUT_LATENCY_MS - elapsedMs));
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

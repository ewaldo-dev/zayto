import { Asset } from "expo-asset";
import { type AudioPlayer, createAudioPlayer } from "expo-audio";
import { Platform } from "react-native";
import { useAppStore } from "../store/useAppStore";
import { ensurePlaybackAudioMode } from "./audioMode";
import { disposeManagedAudioPlayer, isFailedAudioStatus } from "./audioPlayerAdapter";
import {
  beginCue,
  endCue,
  getRemainingCueMs,
  isVoiceActive,
  markCueSounding,
  stopCue,
} from "./cueClock";
import {
  canPlayCue,
  FEEDBACK_CUE_DURATION_MS,
  FEEDBACK_CUE_VOICE_WAIT_MS,
  FeedbackCue,
} from "./feedbackCueModel";

const CUE_SOURCES: Record<FeedbackCue, number> = {
  "correct-1": require("../../assets/sounds/correct-1.wav"),
  "correct-2": require("../../assets/sounds/correct-2.wav"),
  "correct-3": require("../../assets/sounds/correct-3.wav"),
  "correct-4": require("../../assets/sounds/correct-4.wav"),
  "completion-1": require("../../assets/sounds/completion-1.wav"),
  "completion-2": require("../../assets/sounds/completion-2.wav"),
  "completion-3": require("../../assets/sounds/completion-3.wav"),
  "completion-4": require("../../assets/sounds/completion-4.wav"),
  wrong: require("../../assets/sounds/wrong.wav"),
  complete: require("../../assets/sounds/complete.wav"),
  "level-up": require("../../assets/sounds/level-up.wav"),
};

interface CuePlayer {
  player: AudioPlayer;
  needsRewind: boolean;
  onPlaying: (() => void) | null;
  onFinished: (() => void) | null;
  onFailed: (() => void) | null;
}

const cuePlayers = new Map<FeedbackCue, CuePlayer>();
let hasReportedFailure = false;

function reportFailure(cue: FeedbackCue, error: unknown): void {
  if (hasReportedFailure) return;
  hasReportedFailure = true;
  console.warn(`Failed to play feedback sound '${cue}':`, error);
}

function dropCuePlayer(cue: FeedbackCue): void {
  const cuePlayer = cuePlayers.get(cue);
  cuePlayers.delete(cue);
  if (cuePlayer) disposeManagedAudioPlayer({ kind: "native", player: cuePlayer.player });
}

function getCuePlayer(cue: FeedbackCue): CuePlayer {
  const existing = cuePlayers.get(cue);
  if (existing) return existing;
  const player = createAudioPlayer(CUE_SOURCES[cue]);
  const created: CuePlayer = {
    player,
    needsRewind: false,
    onPlaying: null,
    onFinished: null,
    onFailed: null,
  };
  cuePlayers.set(cue, created);
  player.addListener("playbackStatusUpdate", (status) => {
    if (cuePlayers.get(cue) !== created) return;
    if (isFailedAudioStatus(status)) {
      dropCuePlayer(cue);
      created.onFailed?.();
    } else if (status.didJustFinish) {
      created.onFinished?.();
    } else if (status.playing) {
      // Repeated while the cue sounds, but only the first one marks the start.
      created.onPlaying?.();
      created.onPlaying = null;
    }
  });
  return created;
}

async function startCue(cue: FeedbackCue): Promise<void> {
  let isCancelled = false;
  let started: AudioPlayer | null = null;
  const control = (change: (player: AudioPlayer) => void) => {
    try {
      if (started) change(started);
    } catch {
      dropCuePlayer(cue);
    }
  };
  const stop = () => {
    isCancelled = true;
    control((player) => player.pause());
  };
  const setVolume = (volume: number) => {
    control((player) => {
      player.volume = volume;
    });
  };
  beginCue({
    durationMs: FEEDBACK_CUE_DURATION_MS[cue],
    voiceWaitMs: FEEDBACK_CUE_VOICE_WAIT_MS[cue],
    stop,
    setVolume,
  });

  try {
    await ensurePlaybackAudioMode();
    if (isCancelled) return;
    const cuePlayer = getCuePlayer(cue);
    cuePlayer.onPlaying = () => markCueSounding(stop);
    cuePlayer.onFailed = () => endCue(stop);
    cuePlayer.onFinished = () => {
      // With time left, this event is a late one from the previous play of the same player.
      if (getRemainingCueMs() === 0) endCue(stop);
    };
    // Android already plays on when a finished player is rewound, so a stop must reach it now.
    started = cuePlayer.player;
    // A voice may have faded the previous play.
    if (cuePlayer.player.volume !== 1) cuePlayer.player.volume = 1;
    if (Platform.OS === "android") {
      // A short clip that loaded while paused stays silent on its first play, although the player
      // reports that it plays (media3 1.9). A rewind during play gives it a new audio track.
      cuePlayer.player.play();
      await cuePlayer.player.seekTo(0);
      return;
    }
    if (cuePlayer.needsRewind) {
      await cuePlayer.player.seekTo(0);
      if (isCancelled) return;
    }
    cuePlayer.needsRewind = true;
    cuePlayer.player.play();
  } catch (error) {
    if (isCancelled) return;
    endCue(stop);
    dropCuePlayer(cue);
    reportFailure(cue, error);
  }
}

/** Plays a short cue unless the learner switched it off or a voice is active. Never throws. */
export function playCue(cue: FeedbackCue): void {
  const { soundEffects, reviewSilentMode } = useAppStore.getState();
  const conditions = { soundEffects, silentMode: reviewSilentMode, voiceActive: isVoiceActive() };
  if (canPlayCue(conditions)) void startCue(cue);
}

/** Without this, a player fetches its file over Wi-Fi again for every replay. */
async function copyDevServerFiles(): Promise<void> {
  if (!__DEV__) return;
  await Asset.loadAsync(Object.values(CUE_SOURCES)).catch(() => {});
}

/** Loads the players ahead, so the first cue is not late. Never rejects. */
export async function preloadFeedbackSounds(): Promise<void> {
  if (!useAppStore.getState().soundEffects) return;
  void ensurePlaybackAudioMode();
  await copyDevServerFiles();
  if (!useAppStore.getState().soundEffects) return;
  for (const cue of Object.keys(CUE_SOURCES) as FeedbackCue[]) {
    try {
      getCuePlayer(cue);
    } catch (error) {
      reportFailure(cue, error);
    }
  }
}

/** Frees all players once the sounds are switched off. A later cue or preload makes new ones. */
export function releaseFeedbackSounds(): void {
  stopCue();
  for (const cue of cuePlayers.keys()) dropCuePlayer(cue);
}

import type { EventSubscription } from "expo";
import { type AudioPlayer, type AudioStatus, createAudioPlayer } from "expo-audio";
import { Platform } from "react-native";
import { fadeCueForVoice, stopCue } from "./cueClock";

export type ManagedAudioPlayer =
  { kind: "native"; player: AudioPlayer } | { kind: "web"; audio: HTMLAudioElement };

export interface ManagedPlayerCallbacks {
  isCurrent: () => boolean;
  onFinished: () => void;
  onError: () => void;
}

export interface CreatedManagedPlayer {
  managed: ManagedAudioPlayer;
  subscription: EventSubscription | null;
}

export function isFailedAudioStatus(status: AudioStatus): boolean {
  return (
    Boolean(status.error) ||
    status.playbackState === "failed" ||
    Boolean(status.mediaServicesDidReset)
  );
}

export function removeAudioSubscription(sub: EventSubscription | null): void {
  if (!sub) return;
  try {
    sub.remove();
  } catch {
    // Ignore listener cleanup errors.
  }
}

const disposedPlayers = new WeakSet<ManagedAudioPlayer>();

function ignoreErrors(cleanup: () => void): void {
  try {
    cleanup();
  } catch {
    // Ignore cleanup errors on already-disposed players.
  }
}

/** Idempotent: a second call for the same managed player does nothing. */
export function disposeManagedAudioPlayer(managed: ManagedAudioPlayer): void {
  if (disposedPlayers.has(managed)) return;
  disposedPlayers.add(managed);
  if (managed.kind === "native") {
    ignoreErrors(() => managed.player.pause());
    ignoreErrors(() => managed.player.remove());
    // On Android `remove` keeps the native player, and phones allow only a few dozen of them.
    ignoreErrors(() => managed.player.release());
  } else {
    releaseWebAudioElement(managed.audio);
  }
}

export function disposeCreatedPlayer(created: CreatedManagedPlayer): void {
  removeAudioSubscription(created.subscription);
  disposeManagedAudioPlayer(created.managed);
}

export function releaseWebAudioElement(audio: HTMLAudioElement): void {
  try {
    audio.onended = null;
    audio.onerror = null;
    audio.pause();
  } catch {}
}

/** Starts a voice, after a running feedback cue has faded, so the two never overlap. */
export async function createAndStartManagedPlayer(
  sourceUri: string,
  playbackRate: number,
  callbacks: ManagedPlayerCallbacks
): Promise<CreatedManagedPlayer | null> {
  await fadeCueForVoice();
  if (!callbacks.isCurrent()) return null;
  stopCue();

  if (Platform.OS === "web") {
    if (typeof window === "undefined" || !window.Audio) {
      return null;
    }
    const webAudio = new window.Audio();
    webAudio.src = sourceUri;
    webAudio.playbackRate = playbackRate;
    webAudio.onended = () => {
      if (callbacks.isCurrent()) {
        callbacks.onFinished();
      }
    };
    webAudio.onerror = () => {
      if (callbacks.isCurrent()) {
        callbacks.onError();
      }
    };
    try {
      await webAudio.play();
    } catch (error) {
      releaseWebAudioElement(webAudio);
      throw error;
    }
    if (!callbacks.isCurrent()) {
      releaseWebAudioElement(webAudio);
      return null;
    }
    return { managed: { kind: "web", audio: webAudio }, subscription: null };
  }

  const player = createAudioPlayer(sourceUri);
  if (!callbacks.isCurrent()) {
    disposeManagedAudioPlayer({ kind: "native", player });
    return null;
  }

  const subscription = player.addListener("playbackStatusUpdate", (status: AudioStatus) => {
    if (!callbacks.isCurrent()) return;
    if (isFailedAudioStatus(status)) {
      callbacks.onError();
      return;
    }
    if (status.didJustFinish) {
      callbacks.onFinished();
    }
  });

  const created: CreatedManagedPlayer = { managed: { kind: "native", player }, subscription };
  try {
    if (playbackRate !== 1.0) {
      player.setPlaybackRate(playbackRate);
    }
    player.play();
  } catch (error) {
    disposeCreatedPlayer(created);
    throw error;
  }
  return created;
}

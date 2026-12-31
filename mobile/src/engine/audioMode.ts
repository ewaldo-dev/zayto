import { type AudioMode, setAudioModeAsync } from "expo-audio";
import { Platform } from "react-native";

/**
 * Android keeps the last interruption mode when none is given, and pauses other apps for every
 * short sound when none was ever given. Ducking only lowers their volume. iOS mixes by default.
 */
function buildAudioMode(allowsRecording: boolean): Partial<AudioMode> {
  return {
    allowsRecording,
    playsInSilentMode: true,
    interruptionMode: Platform.OS === "android" ? "duckOthers" : "mixWithOthers",
  };
}

export async function applyPlaybackAudioMode(): Promise<void> {
  await setAudioModeAsync(buildAudioMode(false));
}

export async function applyRecordingAudioMode(): Promise<void> {
  await setAudioModeAsync(buildAudioMode(true));
}

let playbackModeReady: Promise<void> | null = null;

/** Sets the playback mode once per app start. Never rejects. */
export function ensurePlaybackAudioMode(): Promise<void> {
  if (Platform.OS === "web") return Promise.resolve();
  playbackModeReady ??= applyPlaybackAudioMode().catch((err) => {
    console.warn("Failed to configure audio mode:", err);
  });
  return playbackModeReady;
}

import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import {
  createAudioPlayer,
  getRecordingPermissionsAsync,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import * as Haptics from "expo-haptics";
import { suraytAudio } from "../../../engine/audio";
import {
  computeUserPlaybackMs,
  resolveMinRecordMs,
  resolveNativePlaybackMs,
  ShadowPrompt,
} from "../model/shadowPrompt";

export type PlaybackPhase = "idle" | "native" | "user";
export type MicPermissionState = "unknown" | "granted" | "denied";

export interface UseShadowRecorderOptions {
  autoPlayNative?: boolean;
}

/**
 * Manages hold-to-record audio capture, just-in-time microphone permissions,
 * slow native playback, and dynamic A/B comparison (Native -> User).
 */
export function useShadowRecorder(prompt: ShadowPrompt, options: UseShadowRecorderOptions = {}) {
  const { autoPlayNative = true } = options;
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const [isRecording, setIsRecording] = useState(false);
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [recordedDurationMs, setRecordedDurationMs] = useState<number>(1100);
  const [playbackPhase, setPlaybackPhase] = useState<PlaybackPhase>("idle");
  const [permissionState, setPermissionState] = useState<MicPermissionState>(
    Platform.OS === "web" ? "denied" : "unknown"
  );
  const [hintText, setHintText] = useState<string | null>(null);

  const recordStartRef = useRef<number>(0);
  const timer1Ref = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timer2Ref = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = () => {
    if (timer1Ref.current) clearTimeout(timer1Ref.current);
    if (timer2Ref.current) clearTimeout(timer2Ref.current);
  };

  useEffect(() => {
    if (Platform.OS === "web") return;
    let active = true;
    getRecordingPermissionsAsync()
      .then((perm) => {
        if (!active) return;
        if (perm.granted) {
          setPermissionState("granted");
        } else if (!perm.canAskAgain) {
          setPermissionState("denied");
        } else {
          setPermissionState("unknown");
        }
      })
      .catch(() => {
        // Keep unknown state if permission check is unavailable.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setIsRecording(false);
    setRecordedUri(null);
    setRecordedDurationMs(1100);
    setPlaybackPhase("idle");
    setHintText(null);
    if (autoPlayNative && (prompt.audioUrl || prompt.audioAltUrl)) {
      suraytAudio.playPronunciation(prompt.id, prompt.audioUrl, 1.0, prompt.audioAltUrl);
    }
    return () => clearTimers();
  }, [prompt.id, prompt.audioUrl, prompt.audioAltUrl, autoPlayNative]);

  const playNativeNormal = async () => {
    if (!prompt.audioUrl && !prompt.audioAltUrl) return;
    setPlaybackPhase("native");
    await suraytAudio.playPronunciation(prompt.id, prompt.audioUrl, 1.0, prompt.audioAltUrl);
    clearTimers();
    timer1Ref.current = setTimeout(() => {
      setPlaybackPhase("idle");
    }, resolveNativePlaybackMs(prompt));
  };

  const playNativeSlow = async () => {
    if (!prompt.audioUrl && !prompt.audioAltUrl) return;
    setPlaybackPhase("native");
    await suraytAudio.playPronunciation(prompt.id, prompt.audioUrl, 0.75, prompt.audioAltUrl);
    clearTimers();
    timer1Ref.current = setTimeout(
      () => {
        setPlaybackPhase("idle");
      },
      Math.round(resolveNativePlaybackMs(prompt) * 1.35)
    );
  };

  const playABComparison = async (userUri: string, durationOverrideMs?: number) => {
    clearTimers();
    const nativeMs = resolveNativePlaybackMs(prompt);
    const userMs = computeUserPlaybackMs(durationOverrideMs ?? recordedDurationMs);

    setPlaybackPhase("native");
    if (prompt.audioUrl || prompt.audioAltUrl) {
      await suraytAudio.playPronunciation(prompt.id, prompt.audioUrl, 1.0, prompt.audioAltUrl);
    }

    timer1Ref.current = setTimeout(() => {
      Haptics.selectionAsync();
      setPlaybackPhase("user");
      try {
        const player = createAudioPlayer(userUri);
        player.play();
      } catch {
        // Ignore playback errors on transient local files.
      }

      timer2Ref.current = setTimeout(() => {
        setPlaybackPhase("idle");
      }, userMs);
    }, nativeMs);
  };

  const requestPermission = async (): Promise<boolean> => {
    if (Platform.OS === "web") return false;
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (perm.granted) {
        setPermissionState("granted");
        setHintText(null);
        return true;
      }
      setPermissionState("denied");
      setHintText("Geen microfoontoegang. Je kunt hieronder stil verder oefenen.");
      return false;
    } catch {
      setPermissionState("denied");
      setHintText("Kon microfoontoestemming niet opvragen.");
      return false;
    }
  };

  const handlePressIn = async () => {
    if (Platform.OS === "web") return;
    try {
      clearTimers();
      setPlaybackPhase("idle");
      setHintText(null);

      if (permissionState !== "granted") {
        const granted = await requestPermission();
        if (!granted) return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      recordStartRef.current = Date.now();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setIsRecording(true);
    } catch {
      setIsRecording(false);
      setHintText("Kon microfoon niet starten. Probeer opnieuw of oefen stil verder.");
    }
  };

  const handlePressOut = async () => {
    if (!isRecording) return;
    const elapsedMs = Date.now() - recordStartRef.current;
    const minMs = resolveMinRecordMs(prompt);
    setIsRecording(false);

    try {
      await recorder.stop();
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });

      if (elapsedMs < minMs) {
        setHintText("Houd de knop iets langer ingedrukt tijdens het spreken");
        return;
      }

      const uri = recorder.uri;
      if (uri) {
        setRecordedDurationMs(elapsedMs);
        setRecordedUri(uri);
        await playABComparison(uri, elapsedMs);
      }
    } catch {
      setHintText("Opname kon niet worden verwerkt. Probeer het nog eens.");
    }
  };

  const resetRecording = () => {
    Haptics.selectionAsync();
    clearTimers();
    setRecordedUri(null);
    setPlaybackPhase("idle");
  };

  return {
    isRecording,
    recordedUri,
    recordedDurationMs,
    playbackPhase,
    permissionState,
    hintText,
    playNativeNormal,
    playNativeSlow,
    playABComparison,
    requestPermission,
    handlePressIn,
    handlePressOut,
    resetRecording,
  };
}

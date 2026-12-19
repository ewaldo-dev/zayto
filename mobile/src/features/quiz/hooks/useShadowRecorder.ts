import { useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform } from "react-native";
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
  const [canAskAgain, setCanAskAgain] = useState<boolean>(Platform.OS !== "web");
  const [hintText, setHintText] = useState<string | null>(null);

  const isMountedRef = useRef<boolean>(true);
  const isPressingRef = useRef<boolean>(false);
  const activeRecordingRef = useRef<boolean>(false);
  const playbackTokenRef = useRef<number>(0);
  const userPlayerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const recordStartRef = useRef<number>(0);
  const timer1Ref = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timer2Ref = useRef<ReturnType<typeof setTimeout> | null>(null);

  const disposeUserPlayer = () => {
    const player = userPlayerRef.current;
    userPlayerRef.current = null;
    if (!player) return;
    try {
      if (typeof player.pause === "function") {
        player.pause();
      }
      const disposable = player as unknown as {
        release?: () => void;
        remove?: () => void;
      };
      if (typeof disposable.release === "function") {
        disposable.release();
      } else if (typeof disposable.remove === "function") {
        disposable.remove();
      }
    } catch {
      // Ignore cleanup errors on already-disposed native players.
    }
  };

  const clearTimers = () => {
    playbackTokenRef.current += 1;
    if (timer1Ref.current) {
      clearTimeout(timer1Ref.current);
      timer1Ref.current = null;
    }
    if (timer2Ref.current) {
      clearTimeout(timer2Ref.current);
      timer2Ref.current = null;
    }
    disposeUserPlayer();
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      isPressingRef.current = false;
      clearTimers();
      if (activeRecordingRef.current) {
        activeRecordingRef.current = false;
        recorder.stop().catch(() => {});
        setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        }).catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return;
    let active = true;
    getRecordingPermissionsAsync()
      .then((perm) => {
        if (!active || !isMountedRef.current) return;
        if (perm.granted) {
          setPermissionState("granted");
          setCanAskAgain(true);
        } else if (!perm.canAskAgain) {
          setPermissionState("denied");
          setCanAskAgain(false);
        } else {
          setPermissionState("unknown");
          setCanAskAgain(true);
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
    if (autoPlayNative && (prompt.audioUrl || prompt.audioAltUrl)) {
      suraytAudio.playPronunciation(prompt.id, prompt.audioUrl, 1.0, prompt.audioAltUrl);
    }
    return () => clearTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prompt.id, prompt.audioUrl, prompt.audioAltUrl, autoPlayNative]);

  const playNativeNormal = async () => {
    if (!prompt.audioUrl && !prompt.audioAltUrl) return;
    clearTimers();
    const token = playbackTokenRef.current;
    setPlaybackPhase("native");
    await suraytAudio.playPronunciation(prompt.id, prompt.audioUrl, 1.0, prompt.audioAltUrl);
    if (!isMountedRef.current || playbackTokenRef.current !== token) return;
    timer1Ref.current = setTimeout(() => {
      if (!isMountedRef.current || playbackTokenRef.current !== token) return;
      setPlaybackPhase("idle");
    }, resolveNativePlaybackMs(prompt));
  };

  const playNativeSlow = async () => {
    if (!prompt.audioUrl && !prompt.audioAltUrl) return;
    clearTimers();
    const token = playbackTokenRef.current;
    setPlaybackPhase("native");
    await suraytAudio.playPronunciation(prompt.id, prompt.audioUrl, 0.75, prompt.audioAltUrl);
    if (!isMountedRef.current || playbackTokenRef.current !== token) return;
    timer1Ref.current = setTimeout(
      () => {
        if (!isMountedRef.current || playbackTokenRef.current !== token) return;
        setPlaybackPhase("idle");
      },
      Math.round(resolveNativePlaybackMs(prompt) * 1.35)
    );
  };

  const playABComparison = async (userUri: string, durationOverrideMs?: number) => {
    clearTimers();
    const token = playbackTokenRef.current;
    const nativeMs = resolveNativePlaybackMs(prompt);
    const userMs = computeUserPlaybackMs(durationOverrideMs ?? recordedDurationMs);

    setPlaybackPhase("native");
    if (prompt.audioUrl || prompt.audioAltUrl) {
      await suraytAudio.playPronunciation(prompt.id, prompt.audioUrl, 1.0, prompt.audioAltUrl);
      if (!isMountedRef.current || playbackTokenRef.current !== token) return;
    }

    timer1Ref.current = setTimeout(() => {
      if (!isMountedRef.current || playbackTokenRef.current !== token) return;
      Haptics.selectionAsync();
      setPlaybackPhase("user");
      try {
        disposeUserPlayer();
        const player = createAudioPlayer(userUri);
        userPlayerRef.current = player;
        player.play();
      } catch {
        // Ignore playback errors on transient local files.
      }

      timer2Ref.current = setTimeout(() => {
        if (!isMountedRef.current || playbackTokenRef.current !== token) return;
        disposeUserPlayer();
        setPlaybackPhase("idle");
      }, userMs);
    }, nativeMs);
  };

  useEffect(() => {
    if (Platform.OS === "web" || permissionState !== "denied") return;
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") return;
      getRecordingPermissionsAsync()
        .then((perm) => {
          if (!isMountedRef.current) return;
          if (perm.granted) {
            setPermissionState("granted");
            setCanAskAgain(true);
            setHintText(null);
          } else {
            setCanAskAgain(perm.canAskAgain);
          }
        })
        .catch(() => {
          // Keep current state if re-check fails.
        });
    });
    return () => {
      sub.remove();
    };
  }, [permissionState]);

  const openSettings = () => {
    if (Platform.OS === "web") return;
    void Linking.openSettings().catch(() => {
      // Ignore failures when the OS settings screen cannot be opened.
    });
  };

  const requestPermission = async (): Promise<boolean> => {
    if (Platform.OS === "web") return false;
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!isMountedRef.current) return false;
      if (perm.granted) {
        setPermissionState("granted");
        setCanAskAgain(true);
        setHintText(null);
        return true;
      }
      setPermissionState("denied");
      setCanAskAgain(perm.canAskAgain);
      setHintText(
        perm.canAskAgain
          ? "Geen microfoontoegang. Je kunt hieronder stil verder oefenen."
          : "Microfoon is geblokkeerd. Zet deze aan via instellingen of oefen stil verder."
      );
      return false;
    } catch {
      if (!isMountedRef.current) return false;
      setPermissionState("denied");
      setHintText("Kon microfoontoestemming niet opvragen.");
      return false;
    }
  };

  const handlePressIn = async () => {
    if (Platform.OS === "web") return;
    isPressingRef.current = true;
    try {
      clearTimers();
      setPlaybackPhase("idle");
      setHintText(null);

      if (permissionState !== "granted") {
        isPressingRef.current = false;
        if (permissionState === "denied" && !canAskAgain) {
          setHintText(
            "Microfoon is geblokkeerd. Zet deze aan via instellingen of oefen stil verder."
          );
          return;
        }
        const granted = await requestPermission();
        if (granted && isMountedRef.current) {
          setHintText("Microfoon ingeschakeld. Houd opnieuw ingedrukt om in te spreken.");
        }
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      if (!isPressingRef.current || !isMountedRef.current) {
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(
          () => {}
        );
        return;
      }

      await recorder.prepareToRecordAsync();
      if (!isPressingRef.current || !isMountedRef.current) {
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(
          () => {}
        );
        return;
      }

      recorder.record();
      activeRecordingRef.current = true;
      recordStartRef.current = Date.now();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setIsRecording(true);
    } catch {
      activeRecordingRef.current = false;
      isPressingRef.current = false;
      if (isMountedRef.current) {
        setIsRecording(false);
        setHintText("Kon microfoon niet starten. Probeer opnieuw of oefen stil verder.");
      }
    }
  };

  const handlePressOut = async () => {
    isPressingRef.current = false;
    if (!activeRecordingRef.current) return;
    activeRecordingRef.current = false;
    const elapsedMs = Date.now() - recordStartRef.current;
    const minMs = resolveMinRecordMs(prompt);
    if (isMountedRef.current) {
      setIsRecording(false);
    }

    try {
      await recorder.stop();
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      if (!isMountedRef.current) return;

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
      if (isMountedRef.current) {
        setHintText("Opname kon niet worden verwerkt. Probeer het nog eens.");
      }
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
    canAskAgain,
    hintText,
    playNativeNormal,
    playNativeSlow,
    playABComparison,
    requestPermission,
    openSettings,
    handlePressIn,
    handlePressOut,
    resetRecording,
  };
}

import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import type { EventSubscription } from "expo";
import {
  type AudioPlayer,
  type AudioStatus,
  createAudioPlayer,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import { triggerImpactHaptic, triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { deleteTempRecordingFile } from "../../../core/utils/tempRecordingCleanup";
import { suraytAudio } from "../../../engine/audio";
import { useMicPermission } from "../../../hooks/useMicPermission";
import {
  computeUserPlaybackFallbackMs,
  NATIVE_PLAYBACK_FALLBACK_MS,
  resolveMinRecordMs,
  ShadowPrompt,
} from "../model/shadowPrompt";

export type PlaybackPhase = "idle" | "native" | "user";
export type NativePlaybackRate = 1.0 | 0.75 | null;

const BLOCKED_HINT_NL =
  "Microfoon is geblokkeerd. Zet deze aan via instellingen of oefen stil verder.";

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
  const [activeNativeRate, setActiveNativeRate] = useState<NativePlaybackRate>(null);
  const [hasHeardOwnVoice, setHasHeardOwnVoice] = useState(false);
  const mic = useMicPermission();
  const permissionState = mic.state;
  const canAskAgain = mic.canAskAgain;
  const [hintText, setHintText] = useState<string | null>(null);

  const isMountedRef = useRef<boolean>(true);
  const isPressingRef = useRef<boolean>(false);
  const isPreparingRef = useRef<boolean>(false);
  const activeRecordingRef = useRef<boolean>(false);
  const recorderStopPromiseRef = useRef<Promise<void> | null>(null);
  const recordedUriRef = useRef<string | null>(null);
  const playbackTokenRef = useRef<number>(0);
  const nativeOwnerTokenRef = useRef<symbol | null>(null);
  const userPlayerRef = useRef<AudioPlayer | null>(null);
  const userSubRef = useRef<EventSubscription | null>(null);
  const recordStartRef = useRef<number>(0);
  const timer1Ref = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timer2Ref = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevPromptIdRef = useRef<string>(prompt.id);
  const promptGenerationRef = useRef<number>(0);

  const disposeUserPlayer = () => {
    const sub = userSubRef.current;
    userSubRef.current = null;
    try {
      sub?.remove();
    } catch {
      // Ignore listener cleanup errors.
    }
    const player = userPlayerRef.current;
    userPlayerRef.current = null;
    if (!player) return;
    try {
      player.pause();
      player.remove();
    } catch {
      // Ignore cleanup errors on already-disposed native players.
    }
  };

  const clearPlayback = () => {
    playbackTokenRef.current += 1;
    if (timer1Ref.current) {
      clearTimeout(timer1Ref.current);
      timer1Ref.current = null;
    }
    if (timer2Ref.current) {
      clearTimeout(timer2Ref.current);
      timer2Ref.current = null;
    }
    const ownerToken = nativeOwnerTokenRef.current;
    nativeOwnerTokenRef.current = null;
    if (ownerToken) {
      suraytAudio.stopOwned(ownerToken);
    }
    disposeUserPlayer();
  };

  const readRecorderUriSafely = (): string | null => {
    try {
      const raw = recorder.uri;
      return typeof raw === "string" ? raw.trim() || null : null;
    } catch {
      return null;
    }
  };

  const restorePlaybackAudioMode = () =>
    setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
    }).catch(() => {});

  const isGenerationActive = (gen: number) =>
    isMountedRef.current && promptGenerationRef.current === gen;

  const restorePlaybackAudioModeIfIdle = (gen: number) => {
    // Do not clobber recording audio mode if a newer prompt generation already started recording.
    if (
      promptGenerationRef.current !== gen &&
      (isPreparingRef.current || activeRecordingRef.current)
    ) {
      return Promise.resolve();
    }
    return restorePlaybackAudioMode();
  };

  const setTrackedRecordedUri = (nextUri: string | null) => {
    recordedUriRef.current = nextUri;
    if (isMountedRef.current) {
      setRecordedUri(nextUri);
    }
  };

  const discardTrackedRecording = (extraUri?: string | null) => {
    clearPlayback();
    const tracked = recordedUriRef.current;
    setTrackedRecordedUri(null);
    if (tracked) {
      deleteTempRecordingFile(tracked);
    }
    if (extraUri && extraUri !== tracked) {
      deleteTempRecordingFile(extraUri);
    }
  };

  const trackRecorderStop = (): Promise<void> => {
    const existing = recorderStopPromiseRef.current;
    if (existing) {
      return existing;
    }
    const rawPromise = Promise.resolve().then(() => recorder.stop());
    const trackedPromise = rawPromise.then(
      () => undefined,
      () => undefined
    );
    recorderStopPromiseRef.current = trackedPromise;
    void trackedPromise.finally(() => {
      if (recorderStopPromiseRef.current === trackedPromise) {
        recorderStopPromiseRef.current = null;
      }
    });
    return rawPromise;
  };

  const stopAndDiscardActiveRecording = () => {
    if (!activeRecordingRef.current) return;
    activeRecordingRef.current = false;
    const activeUri = readRecorderUriSafely();
    void trackRecorderStop()
      .catch(() => {})
      .finally(() => {
        deleteTempRecordingFile(activeUri);
        const postUri = readRecorderUriSafely();
        if (postUri && postUri !== activeUri) {
          deleteTempRecordingFile(postUri);
        }
      });
    void restorePlaybackAudioMode();
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      isPressingRef.current = false;
      discardTrackedRecording();
      stopAndDiscardActiveRecording();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      promptGenerationRef.current += 1;
    };
  }, [prompt.id]);

  useEffect(() => {
    if (prevPromptIdRef.current !== prompt.id) {
      prevPromptIdRef.current = prompt.id;
      isPressingRef.current = false;
      stopAndDiscardActiveRecording();
      discardTrackedRecording();
      setIsRecording(false);
      setHasHeardOwnVoice(false);
      setPlaybackPhase("idle");
      setActiveNativeRate(null);
      setHintText(null);
    }
    if (autoPlayNative && (prompt.audioUrl || prompt.audioAltUrl)) {
      const ownerToken = Symbol("shadow_autoplay");
      nativeOwnerTokenRef.current = ownerToken;
      void suraytAudio
        .playPronunciation(prompt.id, prompt.audioUrl, 1.0, prompt.audioAltUrl, {
          ownerToken,
          onSettled: () => {
            if (nativeOwnerTokenRef.current === ownerToken) {
              nativeOwnerTokenRef.current = null;
            }
          },
        })
        .then((started) => {
          if (!started && nativeOwnerTokenRef.current === ownerToken) {
            nativeOwnerTokenRef.current = null;
          }
        })
        .catch(() => {
          if (nativeOwnerTokenRef.current === ownerToken) {
            nativeOwnerTokenRef.current = null;
          }
        });
    }
    return () => clearPlayback();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prompt.id, prompt.audioUrl, prompt.audioAltUrl, autoPlayNative]);

  const resetNativeUiToIdle = () => {
    setActiveNativeRate(null);
    setPlaybackPhase("idle");
  };

  const startUserPlayback = (userUri: string, fallbackMs: number, token: number) => {
    setActiveNativeRate(null);
    setPlaybackPhase("user");
    let settled = false;
    const finishUserPlayback = () => {
      if (settled) return;
      settled = true;
      if (timer2Ref.current) {
        clearTimeout(timer2Ref.current);
        timer2Ref.current = null;
      }
      disposeUserPlayer();
      if (!isMountedRef.current || playbackTokenRef.current !== token) return;
      setPlaybackPhase("idle");
      setHasHeardOwnVoice(true);
    };

    try {
      disposeUserPlayer();
      const player = createAudioPlayer(userUri);
      userPlayerRef.current = player;
      userSubRef.current = player.addListener("playbackStatusUpdate", (status: AudioStatus) => {
        if (
          status.didJustFinish ||
          Boolean(status.error) ||
          status.playbackState === "failed" ||
          Boolean(status.mediaServicesDidReset)
        ) {
          finishUserPlayback();
        }
      });
      player.play();
    } catch {
      // Never deadlock the learner if transient local audio fails to play.
      finishUserPlayback();
      return;
    }

    timer2Ref.current = setTimeout(finishUserPlayback, fallbackMs);
  };

  const startNativePlayback = async (
    rate: 1.0 | 0.75,
    onFinished: (token: number) => void,
    onFallback: (token: number) => void
  ) => {
    clearPlayback();
    const token = playbackTokenRef.current;
    const ownerToken = Symbol("shadow_native");
    nativeOwnerTokenRef.current = ownerToken;
    setActiveNativeRate(rate);
    setPlaybackPhase("native");

    let settled = false;
    const settle = (action: (activeToken: number) => void) => {
      if (settled) return;
      settled = true;
      if (timer1Ref.current) {
        clearTimeout(timer1Ref.current);
        timer1Ref.current = null;
      }
      if (nativeOwnerTokenRef.current === ownerToken) {
        nativeOwnerTokenRef.current = null;
      }
      if (!isMountedRef.current || playbackTokenRef.current !== token) return;
      action(token);
    };

    timer1Ref.current = setTimeout(() => {
      settle((activeToken) => {
        suraytAudio.stopOwned(ownerToken);
        onFallback(activeToken);
      });
    }, NATIVE_PLAYBACK_FALLBACK_MS);

    try {
      const started = await suraytAudio.playPronunciation(
        prompt.id,
        prompt.audioUrl,
        rate,
        prompt.audioAltUrl,
        {
          ownerToken,
          onSettled: (reason) => {
            if (reason === "finished") {
              settle(onFinished);
            } else if (reason === "error") {
              settle(onFallback);
            } else {
              // "stopped" or "preempted": reset to idle without triggering user clip.
              settle(resetNativeUiToIdle);
            }
          },
        }
      );
      if (!started) {
        settle(onFallback);
      }
    } catch {
      settle(onFallback);
    }
  };

  const playNativeNormal = async () => {
    if (!prompt.audioUrl && !prompt.audioAltUrl) return;
    await startNativePlayback(1.0, resetNativeUiToIdle, resetNativeUiToIdle);
  };

  const playNativeSlow = async () => {
    if (!prompt.audioUrl && !prompt.audioAltUrl) return;
    await startNativePlayback(0.75, resetNativeUiToIdle, resetNativeUiToIdle);
  };

  const playUserRecording = (userUri: string, durationOverrideMs?: number) => {
    clearPlayback();
    const token = playbackTokenRef.current;
    const fallbackMs = computeUserPlaybackFallbackMs(durationOverrideMs ?? recordedDurationMs);
    startUserPlayback(userUri, fallbackMs, token);
  };

  const playABComparison = async (userUri: string, durationOverrideMs?: number) => {
    const fallbackMs = computeUserPlaybackFallbackMs(durationOverrideMs ?? recordedDurationMs);

    if (!prompt.audioUrl && !prompt.audioAltUrl) {
      clearPlayback();
      startUserPlayback(userUri, fallbackMs, playbackTokenRef.current);
      return;
    }

    await startNativePlayback(
      1.0,
      (activeToken) => {
        triggerSelectionHaptic();
        startUserPlayback(userUri, fallbackMs, activeToken);
      },
      (activeToken) => {
        startUserPlayback(userUri, fallbackMs, activeToken);
      }
    );
  };

  const requestPermission = async (): Promise<boolean> => {
    if (Platform.OS === "web") return false;
    const result = await mic.request();
    if (!isMountedRef.current) return false;
    if (result.granted) {
      setHintText(null);
    } else if (result.failed) {
      setHintText("Kon microfoontoestemming niet opvragen.");
    } else {
      setHintText(
        result.canAskAgain
          ? "Geen microfoontoegang. Je kunt hieronder stil verder oefenen."
          : BLOCKED_HINT_NL
      );
    }
    return result.granted;
  };

  const handlePressIn = async () => {
    if (Platform.OS === "web") return;
    if (isPreparingRef.current || activeRecordingRef.current) {
      return;
    }
    const gen = promptGenerationRef.current;
    isPressingRef.current = true;
    isPreparingRef.current = true;
    let audioModeActivated = false;
    try {
      discardTrackedRecording();
      setActiveNativeRate(null);
      setPlaybackPhase("idle");
      setHintText(null);

      if (permissionState !== "granted") {
        isPressingRef.current = false;
        if (permissionState === "denied" && !canAskAgain) {
          setHintText(BLOCKED_HINT_NL);
          return;
        }
        const granted = await requestPermission();
        if (granted && isGenerationActive(gen)) {
          setHintText("Microfoon ingeschakeld. Houd opnieuw ingedrukt om in te spreken.");
        }
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      audioModeActivated = true;
      if (!isPressingRef.current || !isGenerationActive(gen)) {
        await restorePlaybackAudioModeIfIdle(gen);
        return;
      }

      await recorder.prepareToRecordAsync();
      if (!isPressingRef.current || !isGenerationActive(gen)) {
        const preparedUri = readRecorderUriSafely();
        await trackRecorderStop().catch(() => {});
        await restorePlaybackAudioModeIfIdle(gen);
        if (preparedUri) {
          deleteTempRecordingFile(preparedUri);
        }
        const postUri = readRecorderUriSafely();
        if (postUri && postUri !== preparedUri) {
          deleteTempRecordingFile(postUri);
        }
        return;
      }

      recorder.record();
      activeRecordingRef.current = true;
      recordStartRef.current = Date.now();
      triggerImpactHaptic("medium");
      setIsRecording(true);
    } catch {
      if (promptGenerationRef.current === gen) {
        activeRecordingRef.current = false;
        isPressingRef.current = false;
      }
      if (audioModeActivated) {
        await restorePlaybackAudioModeIfIdle(gen);
      }
      if (isGenerationActive(gen)) {
        setIsRecording(false);
        setHintText("Kon microfoon niet starten. Probeer opnieuw of oefen stil verder.");
      }
    } finally {
      isPreparingRef.current = false;
    }
  };

  const handlePressOut = async () => {
    isPressingRef.current = false;
    if (!activeRecordingRef.current) return;
    const gen = promptGenerationRef.current;
    activeRecordingRef.current = false;
    const elapsedMs = Date.now() - recordStartRef.current;
    const minMs = resolveMinRecordMs(prompt);
    const activeUri = readRecorderUriSafely();
    if (isMountedRef.current) {
      setIsRecording(false);
    }

    let audioModeRestored = false;
    const ensureAudioModeRestored = async () => {
      if (audioModeRestored) return;
      audioModeRestored = true;
      await restorePlaybackAudioModeIfIdle(gen);
    };

    try {
      await trackRecorderStop();
      await ensureAudioModeRestored();
      const uri = readRecorderUriSafely() ?? activeUri;

      if (!isGenerationActive(gen)) {
        if (uri) {
          deleteTempRecordingFile(uri);
        }
        if (activeUri && activeUri !== uri) {
          deleteTempRecordingFile(activeUri);
        }
        return;
      }

      if (elapsedMs < minMs) {
        if (uri) {
          deleteTempRecordingFile(uri);
        }
        if (activeUri && activeUri !== uri) {
          deleteTempRecordingFile(activeUri);
        }
        setHintText("Houd de knop iets langer ingedrukt tijdens het spreken");
        return;
      }

      if (uri) {
        const prevUri = recordedUriRef.current;
        if (prevUri && prevUri !== uri) {
          deleteTempRecordingFile(prevUri);
        }
        setRecordedDurationMs(elapsedMs);
        setHasHeardOwnVoice(false);
        setTrackedRecordedUri(uri);
        await playABComparison(uri, elapsedMs);
      }
    } catch {
      const fallbackUri = readRecorderUriSafely() ?? activeUri;
      if (fallbackUri && fallbackUri !== recordedUriRef.current) {
        deleteTempRecordingFile(fallbackUri);
      }
      if (activeUri && activeUri !== fallbackUri && activeUri !== recordedUriRef.current) {
        deleteTempRecordingFile(activeUri);
      }
      if (isGenerationActive(gen)) {
        setHintText("Opname kon niet worden verwerkt. Probeer het nog eens.");
      }
    } finally {
      await ensureAudioModeRestored();
    }
  };

  const resetRecording = () => {
    discardTrackedRecording();
    setActiveNativeRate(null);
    setPlaybackPhase("idle");
    setHasHeardOwnVoice(false);
  };

  return {
    isRecording,
    recordedUri,
    recordedDurationMs,
    playbackPhase,
    activeNativeRate,
    hasHeardOwnVoice,
    permissionState,
    canAskAgain,
    // A stale "blocked" hint disappears once the user enabled the microphone in settings.
    hintText: permissionState === "granted" && hintText === BLOCKED_HINT_NL ? null : hintText,
    playNativeNormal,
    playNativeSlow,
    playUserRecording,
    playABComparison,
    requestPermission,
    openSettings: mic.openSettings,
    handlePressIn,
    handlePressOut,
    resetRecording,
  };
}

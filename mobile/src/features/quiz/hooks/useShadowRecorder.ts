import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { RecordingPresets, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import { triggerImpactHaptic } from "../../../core/utils/hapticsUtils";
import { deleteTempRecordingFile } from "../../../core/utils/tempRecordingCleanup";
import { useMicPermission } from "../../../hooks/useMicPermission";
import { resolveMinRecordMs, ShadowPrompt } from "../model/shadowPrompt";
import { NativePlaybackRate, PlaybackPhase, useShadowPlayback } from "./useShadowPlayback";

export type { NativePlaybackRate, PlaybackPhase };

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
  const recordStartRef = useRef<number>(0);
  const prevPromptIdRef = useRef<string>(prompt.id);
  const promptGenerationRef = useRef<number>(0);

  const playback = useShadowPlayback({
    prompt,
    recordedDurationMs,
    isMountedRef,
  });
  const {
    clearPlayback,
    resetPlaybackUi,
    setHasHeardOwnVoice,
    startAutoPlayNative,
    playABComparison,
  } = playback;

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
      resetPlaybackUi();
      setHintText(null);
    }
    if (autoPlayNative && (prompt.audioUrl || prompt.audioAltUrl)) {
      startAutoPlayNative(prompt);
    }
    return () => clearPlayback();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    prompt.id,
    prompt.audioUrl,
    prompt.audioAltUrl,
    autoPlayNative,
    clearPlayback,
    resetPlaybackUi,
    setHasHeardOwnVoice,
    startAutoPlayNative,
  ]);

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
      resetPlaybackUi();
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
    resetPlaybackUi();
    setHasHeardOwnVoice(false);
  };

  return {
    isRecording,
    recordedUri,
    recordedDurationMs,
    playbackPhase: playback.playbackPhase,
    activeNativeRate: playback.activeNativeRate,
    hasHeardOwnVoice: playback.hasHeardOwnVoice,
    permissionState,
    canAskAgain,
    // A stale "blocked" hint disappears once the user enabled the microphone in settings.
    hintText: permissionState === "granted" && hintText === BLOCKED_HINT_NL ? null : hintText,
    playNativeNormal: playback.playNativeNormal,
    playNativeSlow: playback.playNativeSlow,
    playUserRecording: playback.playUserRecording,
    playABComparison: playback.playABComparison,
    requestPermission,
    openSettings: mic.openSettings,
    handlePressIn,
    handlePressOut,
    resetRecording,
  };
}

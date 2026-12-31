import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { RecordingPresets, useAudioRecorder } from "expo-audio";
import { triggerImpactHaptic } from "../../../core/utils/hapticsUtils";
import { deleteTempRecordingFile } from "../../../core/utils/tempRecordingCleanup";
import { applyPlaybackAudioMode, applyRecordingAudioMode } from "../../../engine/audioMode";
import { setVoiceActive, stopCue } from "../../../engine/cueClock";
import { useMicPermission } from "../../../hooks/useMicPermission";
import { resolveMinRecordMs, ShadowPrompt } from "../model/shadowPrompt";
import { NativePlaybackRate, PlaybackPhase, useShadowPlayback } from "./useShadowPlayback";

export type { NativePlaybackRate, PlaybackPhase };

const BLOCKED_HINT_NL =
  "Microfoon is geblokkeerd. Zet deze aan via instellingen of oefen stil verder.";

const MIC_START_FAILED_HINT_NL =
  "Kon microfoon niet starten. Probeer opnieuw of oefen stil verder.";
const HOLD_LONGER_HINT_NL = "Houd de knop iets langer ingedrukt tijdens het spreken";
/** Longest wait for `recorder.stop()` before a new press, or the cues after leaving, go on. */
const FINALIZE_WAIT_TIMEOUT_MS = 1500;

interface PendingFinalize {
  generation: number;
  done: Promise<void>;
}

async function waitForFinalize(done: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      done,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error("Previous recording did not stop in time")),
          FINALIZE_WAIT_TIMEOUT_MS
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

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
  const recordingAttemptRef = useRef<number>(0);
  const pendingFinalizeRef = useRef<PendingFinalize | null>(null);
  const recordingVoiceRef = useRef(Symbol("shadow_recording"));

  const playback = useShadowPlayback({
    prompt,
    recordedDurationMs,
    isMountedRef,
  });
  const {
    clearPlayback,
    resetPlaybackUi,
    setHasHeardOwnVoice,
    autoPlayNativeNormal,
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

  const allowCuesIfIdle = () => {
    if (isPreparingRef.current || activeRecordingRef.current) return;
    setVoiceActive(recordingVoiceRef.current, false);
  };

  const restorePlaybackAudioMode = () =>
    applyPlaybackAudioMode()
      .catch(() => {})
      .then(allowCuesIfIdle);

  const isGenerationActive = (gen: number) =>
    isMountedRef.current && promptGenerationRef.current === gen;

  const isAttemptActive = (gen: number, attempt: number) =>
    isGenerationActive(gen) && recordingAttemptRef.current === attempt;

  /** True once a newer prompt took over the recorder, including its `uri` and audio mode. */
  const isRecorderTakenOver = (gen: number) =>
    promptGenerationRef.current !== gen && (isPreparingRef.current || activeRecordingRef.current);

  const restorePlaybackAudioModeIfIdle = (gen: number) => {
    if (isRecorderTakenOver(gen)) {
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
    const attempt = recordingAttemptRef.current;
    const activeUri = readRecorderUriSafely();
    void trackRecorderStop()
      .catch(() => {})
      .finally(() => {
        deleteTempRecordingFile(activeUri);
        if (recordingAttemptRef.current !== attempt) return;
        const postUri = readRecorderUriSafely();
        if (postUri && postUri !== activeUri) {
          deleteTempRecordingFile(postUri);
        }
      });
    void restorePlaybackAudioMode();
  };

  useEffect(() => {
    isMountedRef.current = true;
    const recordingVoice = recordingVoiceRef.current;
    return () => {
      isMountedRef.current = false;
      isPressingRef.current = false;
      discardTrackedRecording();
      stopAndDiscardActiveRecording();
      setTimeout(() => {
        if (!isMountedRef.current) setVoiceActive(recordingVoice, false);
      }, FINALIZE_WAIT_TIMEOUT_MS);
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
    if (autoPlayNative) void autoPlayNativeNormal();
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
    autoPlayNativeNormal,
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
    const attempt = ++recordingAttemptRef.current;
    isPressingRef.current = true;
    isPreparingRef.current = true;
    stopCue();
    let audioModeActivated = false;
    try {
      // An earlier hint stays until this attempt ends, so the mic never moves under the finger.
      discardTrackedRecording();
      resetPlaybackUi();

      if (permissionState !== "granted") {
        isPressingRef.current = false;
        if (permissionState === "denied" && !canAskAgain) {
          setHintText(BLOCKED_HINT_NL);
          return;
        }
        const granted = await requestPermission();
        if (granted && isAttemptActive(gen, attempt)) {
          setHintText("Microfoon ingeschakeld. Houd opnieuw ingedrukt om in te spreken.");
        }
        return;
      }

      // The recorder is shared: let the previous clip on this prompt finish stopping first.
      const pendingFinalize = pendingFinalizeRef.current;
      if (pendingFinalize?.generation === gen) {
        await waitForFinalize(pendingFinalize.done);
        if (!isAttemptActive(gen, attempt)) return;
        if (!isPressingRef.current) {
          setHintText(HOLD_LONGER_HINT_NL);
          return;
        }
      }

      setVoiceActive(recordingVoiceRef.current, true);
      await applyRecordingAudioMode();
      audioModeActivated = true;
      if (!isPressingRef.current || !isAttemptActive(gen, attempt)) {
        await restorePlaybackAudioModeIfIdle(gen);
        return;
      }

      await recorder.prepareToRecordAsync();
      if (!isPressingRef.current || !isAttemptActive(gen, attempt)) {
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
      if (isAttemptActive(gen, attempt)) {
        setIsRecording(false);
        setHintText(MIC_START_FAILED_HINT_NL);
      }
    } finally {
      isPreparingRef.current = false;
      allowCuesIfIdle();
    }
  };

  const handlePressOut = async () => {
    isPressingRef.current = false;
    if (!activeRecordingRef.current) return;
    const gen = promptGenerationRef.current;
    const attempt = recordingAttemptRef.current;
    activeRecordingRef.current = false;
    const elapsedMs = Date.now() - recordStartRef.current;
    const minMs = resolveMinRecordMs(prompt);
    const activeUri = readRecorderUriSafely();
    if (isMountedRef.current) {
      setIsRecording(false);
    }

    let stopFailed = false;
    let stoppedUri: string | null = null;

    // Never rejects. A/B playback stays outside so a new press does not wait for it.
    const finalizeRecorder = async () => {
      try {
        await trackRecorderStop();
      } catch {
        stopFailed = true;
      } finally {
        stoppedUri = isRecorderTakenOver(gen) ? null : readRecorderUriSafely();
        await restorePlaybackAudioModeIfIdle(gen);
      }
    };
    const pendingFinalize: PendingFinalize = { generation: gen, done: finalizeRecorder() };
    pendingFinalizeRef.current = pendingFinalize;
    try {
      await pendingFinalize.done;
    } finally {
      if (pendingFinalizeRef.current === pendingFinalize) {
        pendingFinalizeRef.current = null;
      }
    }

    const uri = stoppedUri ?? activeUri;
    const discardOwnFiles = () => {
      deleteTempRecordingFile(uri);
      if (activeUri !== uri) deleteTempRecordingFile(activeUri);
    };

    if (!isAttemptActive(gen, attempt)) {
      discardOwnFiles();
      return;
    }

    if (stopFailed) {
      discardOwnFiles();
      setHintText("Opname kon niet worden verwerkt. Probeer het nog eens.");
      return;
    }

    if (elapsedMs < minMs) {
      discardOwnFiles();
      setHintText(HOLD_LONGER_HINT_NL);
      return;
    }

    if (!uri) return;
    const prevUri = recordedUriRef.current;
    if (prevUri && prevUri !== uri) {
      deleteTempRecordingFile(prevUri);
    }
    setRecordedDurationMs(elapsedMs);
    setHasHeardOwnVoice(false);
    setHintText(null);
    setTrackedRecordedUri(uri);
    try {
      await playABComparison(uri, elapsedMs);
    } catch {
      if (isAttemptActive(gen, attempt)) {
        setHintText("Opname kon niet worden verwerkt. Probeer het nog eens.");
      }
    }
  };

  /** Stops both clips and keeps the recording. */
  const stopPlayback = () => {
    clearPlayback();
    resetPlaybackUi();
  };

  const resetRecording = () => {
    discardTrackedRecording();
    resetPlaybackUi();
    setHasHeardOwnVoice(false);
    setHintText(null);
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
    stopPlayback,
    resetRecording,
  };
}

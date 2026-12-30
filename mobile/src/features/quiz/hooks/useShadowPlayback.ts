import { useCallback, useEffect, useRef, useState } from "react";
import type { EventSubscription } from "expo";
import { type AudioPlayer, type AudioStatus, createAudioPlayer } from "expo-audio";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { suraytAudio } from "../../../engine/audio";
import { setVoiceActive, stopCue } from "../../../engine/cueClock";
import type { AudioPlaybackRate } from "../../../engine/useAudioPlaybackState";
import {
  computeUserPlaybackFallbackMs,
  NATIVE_PLAYBACK_FALLBACK_MS,
  ShadowPrompt,
} from "../model/shadowPrompt";

export type PlaybackPhase = "idle" | "native" | "user";
export type NativePlaybackRate = AudioPlaybackRate | null;

interface UseShadowPlaybackOptions {
  prompt: ShadowPrompt;
  recordedDurationMs: number;
  isMountedRef: React.MutableRefObject<boolean>;
}

/**
 * Manages native prompt playback, slow playback, user clip playback, and A/B
 * comparison for `useShadowRecorder`, with referentially stable callbacks.
 */
export function useShadowPlayback({
  prompt,
  recordedDurationMs,
  isMountedRef,
}: UseShadowPlaybackOptions) {
  const [playbackPhase, setPlaybackPhase] = useState<PlaybackPhase>("idle");
  const [activeNativeRate, setActiveNativeRate] = useState<NativePlaybackRate>(null);
  const [hasHeardOwnVoice, setHasHeardOwnVoice] = useState(false);

  const promptRef = useRef<ShadowPrompt>(prompt);
  const recordedDurationMsRef = useRef<number>(recordedDurationMs);
  const playbackTokenRef = useRef<number>(0);
  const nativeOwnerTokenRef = useRef<symbol | null>(null);
  const userPlayerRef = useRef<AudioPlayer | null>(null);
  const userSubRef = useRef<EventSubscription | null>(null);
  const userVoiceRef = useRef(Symbol("shadow_user"));
  const timer1Ref = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timer2Ref = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    promptRef.current = prompt;
    recordedDurationMsRef.current = recordedDurationMs;
  });

  const disposeUserPlayer = useCallback(() => {
    const sub = userSubRef.current;
    userSubRef.current = null;
    try {
      sub?.remove();
    } catch {
      // Ignore listener cleanup errors.
    }
    setVoiceActive(userVoiceRef.current, false);
    const player = userPlayerRef.current;
    userPlayerRef.current = null;
    if (!player) return;
    try {
      player.pause();
      player.remove();
    } catch {
      // Ignore cleanup errors on already-disposed native players.
    }
  }, []);

  const clearPlayback = useCallback(() => {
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
  }, [disposeUserPlayer]);

  const resetPlaybackUi = useCallback(() => {
    setActiveNativeRate(null);
    setPlaybackPhase("idle");
  }, []);

  const startUserPlayback = useCallback(
    (userUri: string, fallbackMs: number, token: number) => {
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
        stopCue();
        setVoiceActive(userVoiceRef.current, true);
        player.play();
      } catch {
        // Never deadlock the learner if transient local audio fails to play.
        finishUserPlayback();
        return;
      }

      timer2Ref.current = setTimeout(finishUserPlayback, fallbackMs);
    },
    [disposeUserPlayer, isMountedRef]
  );

  const startNativePlayback = useCallback(
    async (
      { rate, haptic }: { rate: 1.0 | 0.75; haptic: boolean },
      onFinished: (token: number) => void,
      onFallback: (token: number) => void
    ) => {
      clearPlayback();
      const activePrompt = promptRef.current;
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
          activePrompt.id,
          activePrompt.audioUrl,
          rate,
          activePrompt.audioAltUrl,
          {
            ownerToken,
            haptic,
            onSettled: (reason) => {
              if (reason === "finished") {
                settle(onFinished);
              } else if (reason === "error") {
                settle(onFallback);
              } else {
                // "stopped" or "preempted": reset to idle without triggering user clip.
                settle(resetPlaybackUi);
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
    },
    [clearPlayback, isMountedRef, resetPlaybackUi]
  );

  const playNative = useCallback(
    async (clip: { rate: 1.0 | 0.75; haptic: boolean }) => {
      const activePrompt = promptRef.current;
      if (!activePrompt.audioUrl && !activePrompt.audioAltUrl) return;
      await startNativePlayback(clip, resetPlaybackUi, resetPlaybackUi);
    },
    [resetPlaybackUi, startNativePlayback]
  );
  const playNativeNormal = useCallback(() => playNative({ rate: 1.0, haptic: true }), [playNative]);
  const playNativeSlow = useCallback(() => playNative({ rate: 0.75, haptic: true }), [playNative]);
  const autoPlayNativeNormal = useCallback(
    () => playNative({ rate: 1.0, haptic: false }),
    [playNative]
  );

  const playUserRecording = useCallback(
    (userUri: string, durationOverrideMs?: number) => {
      clearPlayback();
      const token = playbackTokenRef.current;
      const fallbackMs = computeUserPlaybackFallbackMs(
        durationOverrideMs ?? recordedDurationMsRef.current
      );
      startUserPlayback(userUri, fallbackMs, token);
    },
    [clearPlayback, startUserPlayback]
  );

  const playABComparison = useCallback(
    async (userUri: string, durationOverrideMs?: number) => {
      const activePrompt = promptRef.current;
      const fallbackMs = computeUserPlaybackFallbackMs(
        durationOverrideMs ?? recordedDurationMsRef.current
      );

      if (!activePrompt.audioUrl && !activePrompt.audioAltUrl) {
        clearPlayback();
        startUserPlayback(userUri, fallbackMs, playbackTokenRef.current);
        return;
      }

      await startNativePlayback(
        { rate: 1.0, haptic: false },
        (activeToken) => {
          triggerSelectionHaptic();
          startUserPlayback(userUri, fallbackMs, activeToken);
        },
        (activeToken) => {
          startUserPlayback(userUri, fallbackMs, activeToken);
        }
      );
    },
    [clearPlayback, startNativePlayback, startUserPlayback]
  );

  return {
    playbackPhase,
    activeNativeRate,
    hasHeardOwnVoice,
    setHasHeardOwnVoice,
    clearPlayback,
    resetPlaybackUi,
    playNativeNormal,
    playNativeSlow,
    autoPlayNativeNormal,
    playUserRecording,
    playABComparison,
  };
}

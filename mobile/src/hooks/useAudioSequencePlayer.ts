import { useCallback, useEffect, useRef, useState } from "react";
import { AudioPlaybackSnapshot, suraytAudio } from "../engine/audio";
import { useAudioPlaybackState } from "../engine/useAudioPlaybackState";
import {
  resolveSequenceToggleAction,
  resolveSingleItemToggleAction,
} from "../engine/audioSequenceModel";

export interface AudioSequenceItem {
  itemId: string;
  audioUrl: string | null | undefined;
  audioAltUrl?: string | null;
}

export type AudioItemStartMode = "fresh" | "resume";

export interface UseAudioSequencePlayerOptions {
  items: readonly AudioSequenceItem[];
  /** Identity of the current sequence (story, reading text). Changing it stops audio. */
  resetKey?: string | null;
  initialRate?: number;
  /** Persists a rate change; the hook already applied it to the audio engine. */
  onRateChange?: (rate: number) => void;
  /** Domain side effects when an item starts or resumes: scrolling, paging, indicator state. */
  onItemStart?: (index: number, mode: AudioItemStartMode, autoAdvance: boolean) => void;
  /** Called when auto-advance ran out of playable items after the last clip finished. */
  onSequenceEnd?: () => void;
}

export interface AudioSequencePlayer {
  playbackSnapshot: AudioPlaybackSnapshot;
  activeIdx: number | null;
  pausedIdx: number | null;
  isAutoPlaying: boolean;
  rate: number;
  /** Toggles one item. Auto-advance after finishing only when `autoAdvance` is true. */
  toggleSingle: (index: number, autoAdvance?: boolean) => void;
  /** Play all / pause / resume with auto-advance. */
  toggleSequence: () => void;
  /** Pauses this sequence's playing clip; returns the paused index or null. */
  pauseActive: () => number | null;
  toggleRate: () => void;
  stopPreview: () => void;
  stop: () => void;
}

type StartFreshFn = (index: number, autoAdvance: boolean) => void;
type ItemFinishedFn = (index: number) => void;

/**
 * Shared playback controller for sequential audio (chapter story sentences, reading
 * paragraphs). It owns pause/resume bookkeeping, live rate changes, auto-advance and
 * reset behaviour; controllers keep their own item ids, scrolling and persistence.
 */
export function useAudioSequencePlayer(
  options: UseAudioSequencePlayerOptions
): AudioSequencePlayer {
  const { items, resetKey, initialRate = 1 } = options;

  const playbackSnapshot = useAudioPlaybackState();

  const [activeIdx, setActiveIdxState] = useState<number | null>(null);
  const [pausedIdx, setPausedIdxState] = useState<number | null>(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [rate, setRateState] = useState<number>(initialRate);

  const activeIdxRef = useRef<number | null>(null);
  const pausedIdxRef = useRef<number | null>(null);
  const isAutoPlayingRef = useRef(false);
  const rateRef = useRef<number>(initialRate);
  const itemsRef = useRef<readonly AudioSequenceItem[]>(items);
  const optionsRef = useRef(options);
  const startFreshRef = useRef<StartFreshFn | null>(null);
  const finishedRef = useRef<ItemFinishedFn | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const playGenRef = useRef(0);
  const ownerTokenRef = useRef<symbol>(Symbol("audio_sequence_player"));

  // Keep refs fresh without touching them during render.
  useEffect(() => {
    itemsRef.current = items;
    optionsRef.current = options;
  });

  const setActiveIdx = useCallback(
    (next: number | null | ((cur: number | null) => number | null)) => {
      const resolved = typeof next === "function" ? next(activeIdxRef.current) : next;
      activeIdxRef.current = resolved;
      setActiveIdxState(resolved);
    },
    []
  );

  const setPausedIdx = useCallback((next: number | null) => {
    pausedIdxRef.current = next;
    setPausedIdxState(next);
  }, []);

  const setAutoPlaying = useCallback((next: boolean) => {
    isAutoPlayingRef.current = next;
    setIsAutoPlaying(next);
  }, []);

  const findNextPlayableIndex = useCallback((index: number): number | null => {
    const list = itemsRef.current;
    for (let i = index + 1; i < list.length; i += 1) {
      if (list[i]?.audioUrl) return i;
    }
    return null;
  }, []);

  const stop = useCallback(() => {
    playGenRef.current += 1;
    setAutoPlaying(false);
    setActiveIdx(null);
    setPausedIdx(null);
    suraytAudio.stop();
  }, [setActiveIdx, setAutoPlaying, setPausedIdx]);

  const stopPreview = useCallback(() => {
    suraytAudio.stopPreview();
  }, []);

  const handleItemFinished = useCallback(
    (index: number) => {
      if (!isAutoPlayingRef.current) {
        setActiveIdx((cur) => (cur === index ? null : cur));
        setPausedIdx(null);
        return;
      }

      const nextIdx = findNextPlayableIndex(index);
      if (nextIdx !== null) {
        startFreshRef.current?.(nextIdx, true);
        return;
      }

      setAutoPlaying(false);
      setActiveIdx(null);
      setPausedIdx(null);
      optionsRef.current.onSequenceEnd?.();
    },
    [findNextPlayableIndex, setActiveIdx, setAutoPlaying, setPausedIdx]
  );

  const startFresh = useCallback<StartFreshFn>(
    (index, autoAdvance) => {
      const item = itemsRef.current[index];

      if (!item?.audioUrl) {
        const nextIdx = autoAdvance ? findNextPlayableIndex(index) : null;
        if (nextIdx !== null) {
          startFreshRef.current?.(nextIdx, true);
          return;
        }
        setAutoPlaying(false);
        setActiveIdx(null);
        setPausedIdx(null);
        return;
      }

      const gen = ++playGenRef.current;
      setPausedIdx(null);
      setActiveIdx(index);
      optionsRef.current.onItemStart?.(index, "fresh", autoAdvance);

      void suraytAudio
        .playPronunciation(item.itemId, item.audioUrl, rateRef.current, item.audioAltUrl ?? null, {
          ownerToken: ownerTokenRef.current,
          onFinished: () => {
            finishedRef.current?.(index);
          },
        })
        .then((started) => {
          const state = suraytAudio.getPlaybackState();
          if (
            !started &&
            playGenRef.current === gen &&
            state.status === "error" &&
            state.errorItemId === item.itemId
          ) {
            setAutoPlaying(false);
            setActiveIdx((cur) => (cur === index ? null : cur));
            setPausedIdx(null);
          }
        });
    },
    [findNextPlayableIndex, setActiveIdx, setAutoPlaying, setPausedIdx]
  );

  useEffect(() => {
    startFreshRef.current = startFresh;
    finishedRef.current = handleItemFinished;
    stopRef.current = stop;
  });

  const toggleSingle = useCallback(
    (index: number, autoAdvance = false) => {
      const item = itemsRef.current[index];
      if (!item) return;

      const snapshot = suraytAudio.getPlaybackState();
      const action = resolveSingleItemToggleAction({
        targetItemId: item.itemId,
        activeAudioItemId: snapshot.activeItemId,
        audioStatus: snapshot.status,
      });

      if (action === "pause") {
        playGenRef.current += 1;
        setAutoPlaying(false);
        const paused = suraytAudio.pause();
        setPausedIdx(paused ? index : null);
        setActiveIdx(paused ? index : null);
        return;
      }

      if (action === "stop_loading") {
        stopRef.current?.();
        return;
      }

      if (action === "resume_exact") {
        const gen = ++playGenRef.current;
        setAutoPlaying(autoAdvance);
        setPausedIdx(null);
        setActiveIdx(index);
        optionsRef.current.onItemStart?.(index, "resume", autoAdvance);
        void suraytAudio.resume(rateRef.current).then((ok) => {
          if (!ok && playGenRef.current === gen) {
            startFreshRef.current?.(index, autoAdvance);
          }
        });
        return;
      }

      setAutoPlaying(autoAdvance);
      startFreshRef.current?.(index, autoAdvance);
    },
    [setActiveIdx, setAutoPlaying, setPausedIdx]
  );

  const toggleSequence = useCallback(() => {
    const list = itemsRef.current;
    if (list.length === 0) return;

    const snapshot = suraytAudio.getPlaybackState();
    const pausedIndex = pausedIdxRef.current;
    const pausedItemId = pausedIndex !== null ? (list[pausedIndex]?.itemId ?? null) : null;
    const currentActiveIdx = activeIdxRef.current;

    const action = resolveSequenceToggleAction({
      isAutoPlaying: isAutoPlayingRef.current,
      audioStatus: snapshot.status,
      activeAudioItemId: snapshot.activeItemId,
      pausedIndex,
      pausedItemId,
      fallbackStartIndex: currentActiveIdx ?? 0,
      itemCount: list.length,
    });

    if (action.type === "pause") {
      playGenRef.current += 1;
      setAutoPlaying(false);
      const paused = suraytAudio.pause();
      if (paused && currentActiveIdx !== null) {
        setPausedIdx(currentActiveIdx);
      } else {
        setPausedIdx(null);
        setActiveIdx(null);
      }
      return;
    }

    if (action.type === "stop_loading") {
      stopRef.current?.();
      return;
    }

    if (action.type === "resume_exact" && pausedIndex !== null) {
      const gen = ++playGenRef.current;
      setAutoPlaying(true);
      setPausedIdx(null);
      setActiveIdx(pausedIndex);
      optionsRef.current.onItemStart?.(pausedIndex, "resume", true);
      void suraytAudio.resume(rateRef.current).then((ok) => {
        if (!ok && playGenRef.current === gen && isAutoPlayingRef.current) {
          startFreshRef.current?.(pausedIndex, true);
        }
      });
      return;
    }

    if (action.type === "play_from_index") {
      setAutoPlaying(true);
      startFreshRef.current?.(action.index, true);
    }
  }, [setActiveIdx, setAutoPlaying, setPausedIdx]);

  const pauseActive = useCallback((): number | null => {
    const snapshot = suraytAudio.getPlaybackState();
    const index = itemsRef.current.findIndex((item) => item.itemId === snapshot.activeItemId);
    if (index < 0) return null;

    if (snapshot.status === "playing") {
      setAutoPlaying(false);
      const paused = suraytAudio.pause();
      if (!paused) return null;
      setPausedIdx(index);
      setActiveIdx(index);
      return index;
    }

    if (snapshot.status === "loading") {
      stopRef.current?.();
    }
    return null;
  }, [setActiveIdx, setAutoPlaying, setPausedIdx]);

  const toggleRate = useCallback(() => {
    const nextRate = rateRef.current === 1 ? 0.75 : 1;
    rateRef.current = nextRate;
    setRateState(nextRate);
    suraytAudio.setPlaybackRate(nextRate);
    optionsRef.current.onRateChange?.(nextRate);
  }, []);

  // Clear paused/active indices when the main player moves away, errors on this item,
  // or returns to idle. One-shot previews use a separate player and must not clear them.
  useEffect(() => {
    const pausedIndex = pausedIdxRef.current;
    if (pausedIndex !== null) {
      const pausedItemId = itemsRef.current[pausedIndex]?.itemId ?? null;
      const isPausedError =
        playbackSnapshot.status === "error" && playbackSnapshot.errorItemId === pausedItemId;
      if (
        playbackSnapshot.activeItemId !== pausedItemId ||
        playbackSnapshot.status === "idle" ||
        isPausedError
      ) {
        setPausedIdx(null);
      }
    }

    const currentActiveIndex = activeIdxRef.current;
    if (currentActiveIndex !== null) {
      const activeItemId = itemsRef.current[currentActiveIndex]?.itemId ?? null;
      const isActiveError =
        playbackSnapshot.status === "error" && playbackSnapshot.errorItemId === activeItemId;
      if (
        playbackSnapshot.status === "idle" ||
        isActiveError ||
        (playbackSnapshot.activeItemId !== null && playbackSnapshot.activeItemId !== activeItemId)
      ) {
        setActiveIdx(null);
        setAutoPlaying(false);
      }
    }
  }, [
    playbackSnapshot.activeItemId,
    playbackSnapshot.errorItemId,
    playbackSnapshot.status,
    setActiveIdx,
    setAutoPlaying,
    setPausedIdx,
  ]);

  const resetKeyRef = useRef(resetKey);
  useEffect(() => {
    if (resetKeyRef.current === resetKey) return;
    resetKeyRef.current = resetKey;
    stopRef.current?.();
  }, [resetKey]);

  useEffect(() => {
    const ownerToken = ownerTokenRef.current;
    return () => {
      suraytAudio.stopOwned(ownerToken);
      isAutoPlayingRef.current = false;
      activeIdxRef.current = null;
      pausedIdxRef.current = null;
    };
  }, []);

  return {
    playbackSnapshot,
    activeIdx,
    pausedIdx,
    isAutoPlaying,
    rate,
    toggleSingle,
    toggleSequence,
    pauseActive,
    toggleRate,
    stopPreview,
    stop,
  };
}

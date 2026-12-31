import { useCallback, useEffect, useRef, useState } from "react";
import { suraytAudio } from "../engine/audio";
import { useAudioPlaybackState } from "../engine/useAudioPlaybackState";
import {
  type AudioItemStartMode,
  type AudioSequenceItem,
  type AudioSequencePlayer,
  type UseAudioSequencePlayerOptions,
  findNextPlayableAudioIndex,
  hasPlayableAudio,
  resolveExternalPlaybackSync,
  resolvePlayableAudioUrls,
  resolveSequenceToggleAction,
  resolveSingleItemToggleAction,
} from "../engine/audioSequenceModel";

export type {
  AudioItemStartMode,
  AudioSequenceItem,
  AudioSequencePlayer,
  UseAudioSequencePlayerOptions,
};

/** `haptic` is false when no tap started this item. */
type StartFreshFn = (index: number, autoAdvance: boolean, haptic?: boolean) => void;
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
  const playbackGenRef = useRef(0);
  const opGenRef = useRef(0);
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

  const clearState = useCallback(() => {
    setAutoPlaying(false);
    setActiveIdx(null);
    setPausedIdx(null);
  }, [setActiveIdx, setAutoPlaying, setPausedIdx]);

  const stop = useCallback(() => {
    playbackGenRef.current += 1;
    opGenRef.current += 1;
    clearState();
    suraytAudio.stopOwned(ownerTokenRef.current);
  }, [clearState]);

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

      const nextIdx = findNextPlayableAudioIndex(itemsRef.current, index);
      if (nextIdx !== null) {
        startFreshRef.current?.(nextIdx, true, false);
        return;
      }

      clearState();
      optionsRef.current.onSequenceEnd?.();
    },
    [clearState, setActiveIdx, setPausedIdx]
  );

  const startFresh = useCallback<StartFreshFn>(
    (index, autoAdvance, haptic = true) => {
      const item = itemsRef.current[index];

      if (!hasPlayableAudio(item)) {
        const nextIdx = autoAdvance ? findNextPlayableAudioIndex(itemsRef.current, index) : null;
        if (nextIdx !== null) {
          startFreshRef.current?.(nextIdx, true, haptic);
          return;
        }
        clearState();
        return;
      }

      const playbackGen = ++playbackGenRef.current;
      const opGen = ++opGenRef.current;
      const { primaryUrl, altUrl } = resolvePlayableAudioUrls(item);
      setPausedIdx(null);
      setActiveIdx(index);
      optionsRef.current.onItemStart?.(index, "fresh", autoAdvance);

      void suraytAudio
        .playPronunciation(item.itemId, primaryUrl, rateRef.current, altUrl, {
          ownerToken: ownerTokenRef.current,
          haptic,
          onFinished: () => {
            if (playbackGenRef.current !== playbackGen) return;
            finishedRef.current?.(index);
          },
        })
        .then((started) => {
          const state = suraytAudio.getPlaybackState();
          if (
            !started &&
            opGenRef.current === opGen &&
            state.status === "error" &&
            state.errorItemId === item.itemId
          ) {
            setAutoPlaying(false);
            setActiveIdx((cur) => (cur === index ? null : cur));
            setPausedIdx(null);
          }
        });
    },
    [clearState, setActiveIdx, setAutoPlaying, setPausedIdx]
  );

  useEffect(() => {
    startFreshRef.current = startFresh;
    finishedRef.current = handleItemFinished;
    stopRef.current = stop;
  });

  const resumeExact = useCallback(
    (index: number, autoAdvance: boolean, requireAutoPlaying: boolean) => {
      const opGen = ++opGenRef.current;
      setAutoPlaying(autoAdvance);
      setPausedIdx(null);
      setActiveIdx(index);
      optionsRef.current.onItemStart?.(index, "resume", autoAdvance);
      void suraytAudio.resume(rateRef.current).then((ok) => {
        if (
          !ok &&
          opGenRef.current === opGen &&
          (!requireAutoPlaying || isAutoPlayingRef.current)
        ) {
          startFreshRef.current?.(index, autoAdvance);
        }
      });
    },
    [setActiveIdx, setAutoPlaying, setPausedIdx]
  );

  const pauseItem = useCallback(
    (index: number | null) => {
      opGenRef.current += 1;
      setAutoPlaying(false);
      const paused = suraytAudio.pause();
      setPausedIdx(paused && index !== null ? index : null);
      setActiveIdx(paused && index !== null ? index : null);
      return paused;
    },
    [setActiveIdx, setAutoPlaying, setPausedIdx]
  );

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
        pauseItem(index);
        return;
      }

      if (action === "stop_loading") {
        stopRef.current?.();
        return;
      }

      if (action === "resume_exact") {
        resumeExact(index, autoAdvance, false);
        return;
      }

      setAutoPlaying(autoAdvance);
      startFreshRef.current?.(index, autoAdvance);
    },
    [pauseItem, resumeExact, setAutoPlaying]
  );

  const toggleSequence = useCallback(() => {
    const list = itemsRef.current;
    if (list.length === 0) return;

    const snapshot = suraytAudio.getPlaybackState();
    const pausedIndex = pausedIdxRef.current;
    const pausedItemId = pausedIndex !== null ? (list[pausedIndex]?.itemId ?? null) : null;
    const currentActiveIdx = activeIdxRef.current;
    const currentActiveItemId =
      currentActiveIdx !== null ? (list[currentActiveIdx]?.itemId ?? null) : null;

    const action = resolveSequenceToggleAction({
      isAutoPlaying: isAutoPlayingRef.current,
      audioStatus: snapshot.status,
      activeAudioItemId: snapshot.activeItemId,
      activeIndex: currentActiveIdx,
      activeItemId: currentActiveItemId,
      pausedIndex,
      pausedItemId,
      fallbackStartIndex: currentActiveIdx ?? 0,
      itemCount: list.length,
    });

    if (action.type === "pause") {
      pauseItem(currentActiveIdx);
      return;
    }

    if (action.type === "stop_loading") {
      stopRef.current?.();
      return;
    }

    if (action.type === "continue_playing") {
      setAutoPlaying(true);
      setPausedIdx(null);
      setActiveIdx(action.index);
      optionsRef.current.onItemStart?.(action.index, "resume", true);
      return;
    }

    if (action.type === "resume_exact" && pausedIndex !== null) {
      resumeExact(pausedIndex, true, true);
      return;
    }

    if (action.type === "play_from_index") {
      setAutoPlaying(true);
      startFreshRef.current?.(action.index, true);
    }
  }, [pauseItem, resumeExact, setActiveIdx, setAutoPlaying, setPausedIdx]);

  const pauseActive = useCallback((): number | null => {
    const snapshot = suraytAudio.getPlaybackState();
    const index = itemsRef.current.findIndex((item) => item.itemId === snapshot.activeItemId);
    if (index < 0) return null;

    if (snapshot.status === "playing") {
      return pauseItem(index) ? index : null;
    }

    if (snapshot.status === "loading") {
      stopRef.current?.();
    }
    return null;
  }, [pauseItem]);

  const toggleRate = useCallback(() => {
    const nextRate = rateRef.current === 1 ? 0.75 : 1;
    rateRef.current = nextRate;
    setRateState(nextRate);
    suraytAudio.setPlaybackRate(nextRate);
    optionsRef.current.onRateChange?.(nextRate);
  }, []);

  // Clear stale or out-of-bounds indices when items shrink or the main player moves away.
  useEffect(() => {
    const currentActiveIndex = activeIdxRef.current;
    const pausedIndex = pausedIdxRef.current;
    const sync = resolveExternalPlaybackSync({
      itemCount: items.length,
      activeIndex: currentActiveIndex,
      activeItemId:
        currentActiveIndex !== null ? (itemsRef.current[currentActiveIndex]?.itemId ?? null) : null,
      pausedIndex,
      pausedItemId: pausedIndex !== null ? (itemsRef.current[pausedIndex]?.itemId ?? null) : null,
      audioStatus: playbackSnapshot.status,
      activeAudioItemId: playbackSnapshot.activeItemId,
      errorItemId: playbackSnapshot.errorItemId,
    });

    if (sync.stopOrphaned) {
      stopRef.current?.();
      return;
    }

    if (sync.clearPaused) {
      setPausedIdx(null);
    }
    if (sync.clearActive) {
      setActiveIdx(null);
      setAutoPlaying(false);
    }
  }, [
    items.length,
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
      // Invalidate pending resume() and finish callbacks so nothing restarts after unmount.
      playbackGenRef.current += 1;
      opGenRef.current += 1;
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

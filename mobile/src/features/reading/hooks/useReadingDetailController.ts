import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ScrollView } from "react-native";
import { useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  ReadingGlossaryItem,
  ReadingParagraphItem,
  ReadingScriptMode,
  ReadingTextItem,
  ReadingViewMode,
  studyContentRepository,
  wordRepository,
} from "../../../core/db/repositories";
import { suraytAudio } from "../../../engine/audio";
import { resolveSingleItemToggleAction } from "../../../engine/audioSequenceModel";
import {
  AlignedSentencePair,
  alignParagraphSentences,
  buildOfflineWordAudioIndex,
} from "../model/readingTextModel";

export interface AlignedParagraphEntry {
  pIdx: number;
  para: ReadingParagraphItem;
  sentences: AlignedSentencePair[];
}

/**
 * Stateful controller hook for ReadingDetailScreen managing story hydration,
 * persisted reading preferences and bookmarks, paragraph audio auto-advance,
 * per-sentence translation/peek toggles, and Fušoqe glossary sheet state.
 */
export function useReadingDetailController(
  id: string | undefined,
  scrollRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>
) {
  const story = useMemo<ReadingTextItem | null>(
    () => (id ? studyContentRepository.getReadingTextById(id) : null),
    [id]
  );

  const glossaryByNum = useMemo(() => {
    const map = new Map<number, ReadingGlossaryItem>();
    for (const item of story?.glossary ?? []) {
      map.set(item.num, item);
    }
    return map;
  }, [story]);

  const alignedParagraphs = useMemo<AlignedParagraphEntry[]>(
    () =>
      (story?.paragraphs ?? []).map((para, pIdx) => ({
        pIdx,
        para,
        sentences: alignParagraphSentences(para, glossaryByNum),
      })),
    [story, glossaryByNum]
  );

  const audioParaIndices = useMemo(
    () =>
      alignedParagraphs.filter((entry) => Boolean(entry.para.audioUrl)).map((entry) => entry.pIdx),
    [alignedParagraphs]
  );

  const initialPrefs = useMemo(() => studyContentRepository.getReadingPreferences(), []);
  const initialBookmark = useMemo(() => {
    if (!id || alignedParagraphs.length === 0) return 0;
    const saved = studyContentRepository.getReadingBookmark(id);
    return Math.min(saved, Math.max(0, alignedParagraphs.length - 1));
  }, [id, alignedParagraphs.length]);

  const [scriptMode, setScriptMode] = useState<ReadingScriptMode>(initialPrefs.scriptMode);
  const [viewMode, setViewMode] = useState<ReadingViewMode>(initialPrefs.viewMode);
  const [playbackRate, setPlaybackRate] = useState<0.75 | 1.0>(initialPrefs.playbackRate);
  const [currentParaIdx, setCurrentParaIdx] = useState<number>(initialBookmark);
  const [activeAudioParaIdx, setActiveAudioParaIdx] = useState<number>(
    audioParaIndices.includes(initialBookmark) ? initialBookmark : (audioParaIndices[0] ?? 0)
  );
  const [pausedParaIdx, setPausedParaIdx] = useState<number | null>(null);
  const [showAllTranslations, setShowAllTranslations] = useState(false);
  const [revealedSentNl, setRevealedSentNl] = useState<Record<string, boolean>>({});
  const [peekedSentences, setPeekedSentences] = useState<Record<string, boolean>>({});
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [selectedGlossary, setSelectedGlossary] = useState<ReadingGlossaryItem | null>(null);
  const [activeParaNums, setActiveParaNums] = useState<number[] | null>(null);
  const [isCompleted, setIsCompleted] = useState<boolean>(() =>
    id ? studyContentRepository.getCompletedReadingIds().has(id) : false
  );

  const audioIndex = useMemo(() => {
    if (!glossaryOpen || !story || story.glossary.length === 0) return new Map();
    return buildOfflineWordAudioIndex(wordRepository.getWordsWithAudio());
  }, [glossaryOpen, story]);

  const playbackSnapshot = useSyncExternalStore(
    suraytAudio.subscribe,
    suraytAudio.getPlaybackState,
    suraytAudio.getPlaybackState
  );

  const playbackRateRef = useRef<0.75 | 1.0>(playbackRate);
  useEffect(() => {
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);

  // Clear pausedParaIdx if another audio item (e.g. a glossary word) replaced the paused player.
  useEffect(() => {
    if (pausedParaIdx === null || !story) return;
    const pausedItemId = `${story.id}_para_${pausedParaIdx}`;
    if (playbackSnapshot.activeItemId !== pausedItemId || playbackSnapshot.status === "idle") {
      setPausedParaIdx(null);
    }
  }, [pausedParaIdx, story, playbackSnapshot.activeItemId, playbackSnapshot.status]);

  const stopAudio = useCallback(() => {
    setPausedParaIdx(null);
    suraytAudio.stop();
  }, []);

  const setPausedIdx = setPausedParaIdx;

  useFocusEffect(
    useCallback(() => {
      return () => {
        stopAudio();
      };
    }, [stopAudio])
  );

  const hasAnyNlTranslation = useMemo(
    () => (story?.paragraphs ?? []).some((p) => p.nl.trim().length > 0),
    [story]
  );

  const updateScriptMode = (next: ReadingScriptMode) => {
    setScriptMode(next);
    studyContentRepository.setReadingPreferences({ scriptMode: next });
  };

  const updateViewMode = (next: ReadingViewMode) => {
    setViewMode(next);
    studyContentRepository.setReadingPreferences({ viewMode: next });
  };

  const goToParagraph = useCallback(
    (nextIdx: number) => {
      if (!story) return;
      const clamped = Math.max(0, Math.min(alignedParagraphs.length - 1, nextIdx));
      setCurrentParaIdx(clamped);
      studyContentRepository.setReadingBookmark(story.id, clamped);
      if (alignedParagraphs[clamped]?.para.audioUrl) {
        if (pausedParaIdx !== null && pausedParaIdx !== clamped) {
          stopAudio();
        }
        setActiveAudioParaIdx(clamped);
      }
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    },
    [story, alignedParagraphs, scrollRef, pausedParaIdx, stopAudio]
  );

  const playbackAdvanceRef = useRef<{
    playFresh: (pIdx: number) => void;
  }>({
    playFresh: () => {},
  });

  const startParagraphFresh = useCallback(
    (pIdx: number) => {
      if (!story) return;
      const entry = alignedParagraphs[pIdx];
      if (!entry?.para.audioUrl) return;
      const itemId = `${story.id}_para_${pIdx}`;

      setPausedIdx(null);
      setActiveAudioParaIdx(pIdx);
      if (viewMode === "paged" && pIdx !== currentParaIdx) {
        goToParagraph(pIdx);
      }

      const nextAudioPos = audioParaIndices.indexOf(pIdx) + 1;
      const nextAudioIdx =
        nextAudioPos > 0 && nextAudioPos < audioParaIndices.length
          ? audioParaIndices[nextAudioPos]
          : null;

      void suraytAudio.playPronunciation(
        itemId,
        entry.para.audioUrl,
        playbackRateRef.current,
        entry.para.audioAltUrl,
        () => {
          if (nextAudioIdx !== null) {
            playbackAdvanceRef.current.playFresh(nextAudioIdx);
          } else {
            setPausedIdx(null);
            setActiveAudioParaIdx(audioParaIndices[0] ?? 0);
          }
        }
      );
    },
    [
      story,
      alignedParagraphs,
      viewMode,
      currentParaIdx,
      goToParagraph,
      audioParaIndices,
      setPausedIdx,
    ]
  );

  useEffect(() => {
    playbackAdvanceRef.current = { playFresh: startParagraphFresh };
  }, [startParagraphFresh]);

  const playParagraphAudio = useCallback(
    (pIdx: number) => {
      if (!story) return;
      const entry = alignedParagraphs[pIdx];
      if (!entry?.para.audioUrl) return;
      const itemId = `${story.id}_para_${pIdx}`;
      const snapshot = suraytAudio.getPlaybackState();
      const action = resolveSingleItemToggleAction({
        targetItemId: itemId,
        activeAudioItemId: snapshot.activeItemId,
        audioStatus: snapshot.status,
      });

      if (action === "pause") {
        const paused = suraytAudio.pause();
        setPausedIdx(paused ? pIdx : null);
        return;
      }

      if (action === "stop_loading") {
        setPausedIdx(null);
        suraytAudio.stop();
        return;
      }

      if (action === "resume_exact") {
        setPausedIdx(null);
        setActiveAudioParaIdx(pIdx);
        void suraytAudio.resume(playbackRateRef.current).then((ok) => {
          if (!ok) {
            startParagraphFresh(pIdx);
          }
        });
        return;
      }

      startParagraphFresh(pIdx);
    },
    [story, alignedParagraphs, setPausedIdx, startParagraphFresh]
  );

  const handleToggleSpeed = () => {
    const nextRate: 0.75 | 1.0 = playbackRate === 1.0 ? 0.75 : 1.0;
    setPlaybackRate(nextRate);
    playbackRateRef.current = nextRate;
    studyContentRepository.setReadingPreferences({ playbackRate: nextRate });
    suraytAudio.setPlaybackRate(nextRate);
  };

  const handleToggleCompleted = () => {
    if (!story) return;
    const next = studyContentRepository.toggleReadingCompleted(story.id);
    setIsCompleted(next);
    if (next) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.selectionAsync();
    }
  };

  const toggleSentenceNl = useCallback((sentKey: string) => {
    setRevealedSentNl((prev) => ({ ...prev, [sentKey]: !prev[sentKey] }));
  }, []);

  const toggleSentencePeek = useCallback((sentKey: string) => {
    setPeekedSentences((prev) => ({ ...prev, [sentKey]: !prev[sentKey] }));
  }, []);

  const openGlossary = useCallback(
    (item: ReadingGlossaryItem | null, paraNums: number[] | null) => {
      const snapshot = suraytAudio.getPlaybackState();
      if (story && snapshot.activeItemId?.startsWith(`${story.id}_para_`)) {
        if (snapshot.status === "playing") {
          const playingParaIdx = Number.parseInt(
            snapshot.activeItemId.slice(`${story.id}_para_`.length),
            10
          );
          const paused = suraytAudio.pause();
          if (paused && Number.isFinite(playingParaIdx)) {
            setPausedIdx(playingParaIdx);
            setActiveAudioParaIdx(playingParaIdx);
          }
        } else if (snapshot.status === "loading") {
          setPausedIdx(null);
          suraytAudio.stop();
        }
      }
      setSelectedGlossary(item);
      setActiveParaNums(paraNums);
      setGlossaryOpen(true);
    },
    [story, setPausedIdx]
  );

  const openParagraphGlossary = useCallback(
    (paraNums: number[]) => {
      openGlossary(null, paraNums);
    },
    [openGlossary]
  );

  const closeGlossary = useCallback(() => {
    suraytAudio.stopPreview();
    setGlossaryOpen(false);
  }, []);

  return {
    story,
    glossaryByNum,
    audioIndex,
    alignedParagraphs,
    audioParaIndices,
    scriptMode,
    viewMode,
    playbackRate,
    currentParaIdx,
    activeAudioParaIdx,
    pausedParaIdx,
    showAllTranslations,
    revealedSentNl,
    peekedSentences,
    glossaryOpen,
    selectedGlossary,
    activeParaNums,
    isCompleted,
    playbackSnapshot,
    hasAnyNlTranslation,
    updateScriptMode,
    updateViewMode,
    goToParagraph,
    playParagraphAudio,
    handleToggleSpeed,
    handleToggleCompleted,
    setShowAllTranslations,
    toggleSentenceNl,
    toggleSentencePeek,
    openGlossary,
    openParagraphGlossary,
    setSelectedGlossary,
    closeGlossary,
    stopAudio,
  };
}

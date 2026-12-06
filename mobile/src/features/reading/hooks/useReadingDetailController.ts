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

  const audioIndex = useMemo(
    () => buildOfflineWordAudioIndex(wordRepository.getWordsWithAudio()),
    []
  );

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
      alignedParagraphs
        .filter((entry) => Boolean(entry.para.audioUrl))
        .map((entry) => entry.pIdx),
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
  const [showAllTranslations, setShowAllTranslations] = useState(false);
  const [revealedSentNl, setRevealedSentNl] = useState<Record<string, boolean>>({});
  const [peekedSentences, setPeekedSentences] = useState<Record<string, boolean>>({});
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [selectedGlossary, setSelectedGlossary] = useState<ReadingGlossaryItem | null>(null);
  const [activeParaNums, setActiveParaNums] = useState<number[] | null>(null);
  const [isCompleted, setIsCompleted] = useState<boolean>(() =>
    id ? studyContentRepository.getCompletedReadingIds().has(id) : false
  );

  const playbackSnapshot = useSyncExternalStore(
    suraytAudio.subscribe,
    suraytAudio.getPlaybackState,
    suraytAudio.getPlaybackState
  );

  useFocusEffect(
    useCallback(() => {
      return () => {
        suraytAudio.stop();
      };
    }, [])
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
        setActiveAudioParaIdx(clamped);
      }
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    },
    [story, alignedParagraphs, scrollRef]
  );

  const playbackAdvanceRef = useRef<{
    play: (pIdx: number, rateOverride?: 0.75 | 1.0) => void;
    rate: 0.75 | 1.0;
  }>({
    play: () => {},
    rate: playbackRate,
  });

  const playParagraphAudio = useCallback(
    (pIdx: number, rateOverride?: 0.75 | 1.0) => {
      if (!story) return;
      const entry = alignedParagraphs[pIdx];
      if (!entry?.para.audioUrl) return;
      const itemId = `${story.id}_para_${pIdx}`;
      const rate = rateOverride ?? playbackRate;

      if (
        playbackSnapshot.activeItemId === itemId &&
        (playbackSnapshot.status === "playing" || playbackSnapshot.status === "loading") &&
        rateOverride === undefined
      ) {
        suraytAudio.stop();
        return;
      }

      setActiveAudioParaIdx(pIdx);
      if (viewMode === "paged" && pIdx !== currentParaIdx) {
        goToParagraph(pIdx);
      }

      const nextAudioPos = audioParaIndices.indexOf(pIdx) + 1;
      const nextAudioIdx =
        nextAudioPos > 0 && nextAudioPos < audioParaIndices.length
          ? audioParaIndices[nextAudioPos]
          : null;

      suraytAudio.playPronunciation(
        itemId,
        entry.para.audioUrl,
        rate,
        entry.para.audioAltUrl,
        () => {
          if (nextAudioIdx !== null) {
            playbackAdvanceRef.current.play(nextAudioIdx, playbackAdvanceRef.current.rate);
          }
        }
      );
    },
    [
      story,
      alignedParagraphs,
      playbackRate,
      playbackSnapshot.activeItemId,
      playbackSnapshot.status,
      viewMode,
      currentParaIdx,
      goToParagraph,
      audioParaIndices,
    ]
  );

  useEffect(() => {
    playbackAdvanceRef.current = {
      play: playParagraphAudio,
      rate: playbackRate,
    };
  }, [playParagraphAudio, playbackRate]);

  const handleToggleSpeed = () => {
    const nextRate: 0.75 | 1.0 = playbackRate === 1.0 ? 0.75 : 1.0;
    setPlaybackRate(nextRate);
    studyContentRepository.setReadingPreferences({ playbackRate: nextRate });
    if (
      story &&
      playbackSnapshot.activeItemId === `${story.id}_para_${activeAudioParaIdx}` &&
      playbackSnapshot.status === "playing"
    ) {
      playParagraphAudio(activeAudioParaIdx, nextRate);
    }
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

  const toggleSentenceNl = (sentKey: string) => {
    setRevealedSentNl((prev) => ({ ...prev, [sentKey]: !prev[sentKey] }));
  };

  const toggleSentencePeek = (sentKey: string) => {
    setPeekedSentences((prev) => ({ ...prev, [sentKey]: !prev[sentKey] }));
  };

  const openGlossary = (item: ReadingGlossaryItem | null, paraNums: number[] | null) => {
    setSelectedGlossary(item);
    setActiveParaNums(paraNums);
    setGlossaryOpen(true);
  };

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
    setSelectedGlossary,
    closeGlossary: () => setGlossaryOpen(false),
  };
}

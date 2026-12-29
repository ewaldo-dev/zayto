import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ScrollView } from "react-native";
import { useFocusEffect } from "expo-router";
import {
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../core/utils/hapticsUtils";
import {
  ReadingGlossaryItem,
  ReadingParagraphItem,
  ReadingScriptMode,
  ReadingTextItem,
  ReadingViewMode,
  studyContentRepository,
  wordRepository,
} from "../../../core/db/repositories";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import { useAudioSequencePlayer } from "../../../hooks/useAudioSequencePlayer";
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
      alignedParagraphs
        .filter((entry) => hasPlayableAudio(entry.para))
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

  const audioIndex = useMemo(() => {
    if (!glossaryOpen || !story || story.glossary.length === 0) return new Map();
    return buildOfflineWordAudioIndex(wordRepository.getWordsWithAudio());
  }, [glossaryOpen, story]);

  const audioItems = useMemo(
    () =>
      story
        ? alignedParagraphs.map((entry) => ({
            itemId: `${story.id}_para_${entry.pIdx}`,
            audioUrl: entry.para.audioUrl,
            audioAltUrl: entry.para.audioAltUrl,
          }))
        : [],
    [story, alignedParagraphs]
  );

  const goToParagraphRef = useRef<(nextIdx: number) => void>(() => {});

  const player = useAudioSequencePlayer({
    items: audioItems,
    resetKey: story?.id ?? null,
    initialRate: initialPrefs.playbackRate,
    onRateChange: (rate) => {
      studyContentRepository.setReadingPreferences({ playbackRate: rate as 0.75 | 1.0 });
    },
    onItemStart: (index, mode) => {
      setActiveAudioParaIdx(index);
      if (mode === "fresh" && viewMode === "paged" && index !== currentParaIdx) {
        goToParagraphRef.current(index);
      }
    },
    onSequenceEnd: () => {
      setActiveAudioParaIdx(audioParaIndices[0] ?? 0);
    },
  });

  const stopAudio = player.stop;
  const { toggleSingle, toggleRate: handleToggleSpeed, pauseActive, stopPreview } = player;
  const { playbackSnapshot, pausedIdx: pausedParaIdx, rate: playbackRate } = player;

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
      if (hasPlayableAudio(alignedParagraphs[clamped]?.para)) {
        if (pausedParaIdx !== null && pausedParaIdx !== clamped) {
          stopAudio();
        }
        setActiveAudioParaIdx(clamped);
      }
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    },
    [story, alignedParagraphs, scrollRef, pausedParaIdx, stopAudio]
  );

  useEffect(() => {
    goToParagraphRef.current = goToParagraph;
  }, [goToParagraph]);

  const playParagraphAudio = useCallback(
    (pIdx: number) => {
      if (!story) return;
      const entry = alignedParagraphs[pIdx];
      if (!hasPlayableAudio(entry?.para)) return;
      toggleSingle(pIdx, true);
    },
    [story, alignedParagraphs, toggleSingle]
  );

  const handleToggleCompleted = () => {
    if (!story) return;
    const next = studyContentRepository.toggleReadingCompleted(story.id);
    setIsCompleted(next);
    if (next) {
      triggerNotificationHaptic("success");
    } else {
      triggerSelectionHaptic();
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
      const pausedIdx = pauseActive();
      if (pausedIdx !== null) {
        setActiveAudioParaIdx(pausedIdx);
      }
      setSelectedGlossary(item);
      setActiveParaNums(paraNums);
      setGlossaryOpen(true);
    },
    [pauseActive]
  );

  const openParagraphGlossary = useCallback(
    (paraNums: number[]) => {
      openGlossary(null, paraNums);
    },
    [openGlossary]
  );

  const closeGlossary = useCallback(() => {
    stopPreview();
    setGlossaryOpen(false);
  }, [stopPreview]);

  return {
    story,
    glossaryByNum,
    audioIndex,
    alignedParagraphs,
    audioParaIndices,
    scriptMode,
    viewMode,
    playbackRate: playbackRate as 0.75 | 1.0,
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

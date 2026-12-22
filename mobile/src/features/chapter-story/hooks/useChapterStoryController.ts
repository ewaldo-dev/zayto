import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ScrollView } from "react-native";
import { useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  chapterStoryRepository,
  ReadingScriptMode,
  StoryCompletionResult,
  StoryWordGloss,
  studyContentRepository,
} from "../../../core/db/repositories";
import { suraytAudio } from "../../../engine/audio";
import { syncUserStatsFromDb } from "../../../engine/tracker";
import {
  buildShuffledStoryQuestions,
  buildStorySentenceViewModel,
  getChapterStoryById,
  ShuffledStoryQuestion,
  StorySentenceViewModel,
} from "../model/chapterStoryModel";

export type ChapterStoryPhase = "intro" | "read" | "questions" | "complete";

export interface ActiveGlossModalState {
  selectedGloss: StoryWordGloss | null;
  sentenceGlosses: StoryWordGloss[];
}

/**
 * Controller hook for ChapterStoryScreen managing the 3-step guided flow:
 * 1. Context intro, 2. Synchronized audio/dual-script reading with tappable 1C-2 glosses,
 * and 3. Shuffled comprehension questions with preserved progress and atomic first-completion XP.
 */
export function useChapterStoryController(
  storyId: string | undefined,
  scrollRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>
) {
  const story = useMemo(() => getChapterStoryById(storyId), [storyId]);

  const sentenceModels = useMemo<StorySentenceViewModel[]>(() => {
    if (!story) return [];
    const rows = chapterStoryRepository.getStorySentencesBySection(story.sourceSection);
    const sentenceIds = rows.map((r) => r.id);
    const wordLookup = chapterStoryRepository.getStoryWordLookup(
      sentenceIds,
      story.familyLessonPrefix
    );
    const knownWordIds = chapterStoryRepository.getKnownWordIds();
    return rows.map((row) =>
      buildStorySentenceViewModel(row, wordLookup[row.id] ?? [], knownWordIds)
    );
  }, [story]);

  const initialPrefs = useMemo(() => studyContentRepository.getReadingPreferences(), []);

  const [phase, setPhase] = useState<ChapterStoryPhase>("intro");
  const [hasEnteredRead, setHasEnteredRead] = useState(false);
  const [scriptMode, setScriptMode] = useState<ReadingScriptMode>(initialPrefs.scriptMode);
  const [playbackRate, setPlaybackRate] = useState<0.75 | 1.0>(initialPrefs.playbackRate);
  const [showAllTranslations, setShowAllTranslations] = useState(false);
  const [revealedNlById, setRevealedNlById] = useState<Record<string, boolean>>({});
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number | null>(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [glossModal, setGlossModal] = useState<ActiveGlossModalState | null>(null);

  const [shuffledQuestions, setShuffledQuestions] = useState<ShuffledStoryQuestion[]>(() =>
    story ? buildShuffledStoryQuestions(story.questions) : []
  );
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answersByQuestionId, setAnswersByQuestionId] = useState<Record<string, string>>({});
  const [completionResult, setCompletionResult] = useState<StoryCompletionResult | null>(null);

  const isAutoPlayingRef = useRef(false);
  const playbackRateRef = useRef<0.75 | 1.0>(playbackRate);
  const cardYMapRef = useRef<Record<number, number>>({});
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);

  const playbackSnapshot = useSyncExternalStore(
    suraytAudio.subscribe,
    suraytAudio.getPlaybackState,
    suraytAudio.getPlaybackState
  );

  const stopAutoPlay = useCallback(() => {
    isAutoPlayingRef.current = false;
    setIsAutoPlaying(false);
    setActiveSentenceIdx(null);
    suraytAudio.stop();
  }, []);

  useFocusEffect(
    useCallback(() => {
      return () => {
        isAutoPlayingRef.current = false;
        setIsAutoPlaying(false);
        suraytAudio.stop();
      };
    }, [])
  );

  const registerSentenceCardY = useCallback((index: number, y: number) => {
    cardYMapRef.current[index] = y;
  }, []);

  const scrollToSentence = useCallback(
    (index: number) => {
      const targetY = cardYMapRef.current[index];
      if (typeof targetY === "number") {
        scrollRef.current?.scrollTo({ y: Math.max(0, targetY - 80), animated: true });
      }
    },
    [scrollRef]
  );

  const playSentenceRef = useRef<
    (index: number, continueAfter: boolean, rateOverride?: 0.75 | 1.0) => void
  >(() => {});

  const playSentenceAt = useCallback(
    (index: number, continueAfter: boolean, rateOverride?: 0.75 | 1.0) => {
      const model = sentenceModels[index];
      if (!model?.sentence.audioUrl) {
        if (continueAfter && index + 1 < sentenceModels.length) {
          playSentenceRef.current(index + 1, true, rateOverride);
        } else {
          isAutoPlayingRef.current = false;
          setIsAutoPlaying(false);
          setActiveSentenceIdx(null);
        }
        return;
      }

      const itemId = `story_sent_${model.sentence.id}`;
      const rate = rateOverride ?? playbackRateRef.current;

      setActiveSentenceIdx(index);
      if (continueAfter) {
        scrollToSentence(index);
      }

      void suraytAudio.playPronunciation(
        itemId,
        model.sentence.audioUrl,
        rate,
        model.sentence.audioAltUrl,
        () => {
          if (continueAfter && isAutoPlayingRef.current) {
            const nextIdx = index + 1;
            if (nextIdx < sentenceModels.length) {
              playSentenceRef.current(nextIdx, true);
            } else {
              isAutoPlayingRef.current = false;
              setIsAutoPlaying(false);
              setActiveSentenceIdx(null);
            }
          } else {
            setActiveSentenceIdx((cur) => (cur === index ? null : cur));
          }
        }
      );
    },
    [sentenceModels, scrollToSentence]
  );

  useEffect(() => {
    playSentenceRef.current = playSentenceAt;
  }, [playSentenceAt]);

  const handleToggleSingleSentence = useCallback(
    (index: number) => {
      const model = sentenceModels[index];
      if (!model) return;
      const itemId = `story_sent_${model.sentence.id}`;
      const isThisActive =
        playbackSnapshot.activeItemId === itemId &&
        (playbackSnapshot.status === "playing" || playbackSnapshot.status === "loading");

      isAutoPlayingRef.current = false;
      setIsAutoPlaying(false);

      if (isThisActive) {
        setActiveSentenceIdx(null);
        suraytAudio.stop();
        return;
      }
      playSentenceAt(index, false);
    },
    [sentenceModels, playbackSnapshot.activeItemId, playbackSnapshot.status, playSentenceAt]
  );

  const handleToggleAutoPlay = useCallback(() => {
    if (isAutoPlayingRef.current) {
      stopAutoPlay();
      return;
    }
    if (sentenceModels.length === 0) return;
    isAutoPlayingRef.current = true;
    setIsAutoPlaying(true);
    const startIdx =
      activeSentenceIdx !== null && activeSentenceIdx < sentenceModels.length
        ? activeSentenceIdx
        : 0;
    playSentenceAt(startIdx, true);
  }, [activeSentenceIdx, sentenceModels.length, playSentenceAt, stopAutoPlay]);

  const handleTogglePlaybackRate = useCallback(() => {
    const nextRate: 0.75 | 1.0 = playbackRate === 1.0 ? 0.75 : 1.0;
    setPlaybackRate(nextRate);
    playbackRateRef.current = nextRate;
    studyContentRepository.setReadingPreferences({ playbackRate: nextRate });
    if (isAutoPlayingRef.current && activeSentenceIdx !== null) {
      playSentenceAt(activeSentenceIdx, true, nextRate);
    }
  }, [playbackRate, activeSentenceIdx, playSentenceAt]);

  const handleChangeScriptMode = useCallback((next: ReadingScriptMode) => {
    setScriptMode(next);
    studyContentRepository.setReadingPreferences({ scriptMode: next });
  }, []);

  const handleToggleSentenceNl = useCallback((sentenceId: string) => {
    setRevealedNlById((prev) => ({ ...prev, [sentenceId]: !prev[sentenceId] }));
  }, []);

  const openGlossModal = useCallback(
    (selectedGloss: StoryWordGloss | null, sentenceGlosses: StoryWordGloss[]) => {
      // Prevent audio collision when inspecting or listening to a word gloss during Play All
      if (isAutoPlayingRef.current) {
        stopAutoPlay();
      } else {
        suraytAudio.stop();
      }
      setGlossModal({ selectedGloss, sentenceGlosses });
    },
    [stopAutoPlay]
  );

  const closeGlossModal = useCallback(() => {
    suraytAudio.stop();
    setGlossModal(null);
  }, []);

  const startReading = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setHasEnteredRead(true);
    setPhase("read");
  }, []);

  const goToQuestions = useCallback(() => {
    Haptics.selectionAsync();
    stopAutoPlay();
    setPhase("questions");
  }, [stopAutoPlay]);

  const returnToStoryFromQuestions = useCallback(() => {
    Haptics.selectionAsync();
    setPhase("read");
  }, []);

  const handleSelectAnswer = useCallback((questionId: string, optionNl: string) => {
    setAnswersByQuestionId((prev) => {
      if (prev[questionId]) return prev;
      Haptics.selectionAsync();
      return { ...prev, [questionId]: optionNl };
    });
  }, []);

  const handleAdvanceQuestion = useCallback(() => {
    if (!story) return;
    if (questionIndex + 1 < shuffledQuestions.length) {
      Haptics.selectionAsync();
      setQuestionIndex((prev) => prev + 1);
      return;
    }

    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;

    const total = shuffledQuestions.length;
    const correctCount = shuffledQuestions.filter(
      (q) => answersByQuestionId[q.id] === q.correctOptionNl
    ).length;
    const scorePct = total > 0 ? Math.round((correctCount / total) * 100) : 100;

    try {
      const result = chapterStoryRepository.recordStoryCompletionWithXp(story.id, scorePct, 25);
      syncUserStatsFromDb();
      setCompletionResult(result);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setPhase("complete");
    } catch (err) {
      isSubmittingRef.current = false;
      throw err;
    }
  }, [story, questionIndex, shuffledQuestions, answersByQuestionId]);

  const handleRestartStory = useCallback(() => {
    if (!story) return;
    Haptics.selectionAsync();
    stopAutoPlay();
    isSubmittingRef.current = false;
    setAnswersByQuestionId({});
    setQuestionIndex(0);
    setCompletionResult(null);
    setShuffledQuestions(buildShuffledStoryQuestions(story.questions));
    setPhase("read");
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [story, stopAutoPlay, scrollRef]);

  const correctAnswersCount = useMemo(
    () => shuffledQuestions.filter((q) => answersByQuestionId[q.id] === q.correctOptionNl).length,
    [shuffledQuestions, answersByQuestionId]
  );

  return {
    story,
    sentenceModels,
    phase,
    hasEnteredRead,
    scriptMode,
    playbackRate,
    showAllTranslations,
    revealedNlById,
    activeSentenceIdx,
    isAutoPlaying,
    playbackSnapshot,
    glossModal,
    shuffledQuestions,
    questionIndex,
    answersByQuestionId,
    correctAnswersCount,
    completionResult,
    setShowAllTranslations,
    registerSentenceCardY,
    handleToggleSingleSentence,
    handleToggleAutoPlay,
    handleTogglePlaybackRate,
    handleChangeScriptMode,
    handleToggleSentenceNl,
    openGlossModal,
    closeGlossModal,
    startReading,
    goToQuestions,
    returnToStoryFromQuestions,
    handleSelectAnswer,
    handleAdvanceQuestion,
    handleRestartStory,
  };
}

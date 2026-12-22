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
import {
  resolveSequenceToggleAction,
  resolveSingleItemToggleAction,
} from "../../../engine/audioSequenceModel";
import { syncUserStatsFromDb } from "../../../engine/tracker";
import {
  buildShuffledStoryQuestions,
  buildStorySentenceViewModel,
  getChapterStoryById,
  ShuffledStoryQuestion,
  StoryReadingMode,
  StorySentenceViewModel,
} from "../model/chapterStoryModel";

export type ChapterStoryPhase = "intro" | "read" | "questions" | "complete";

export interface ActiveGlossModalState {
  sentenceId: string;
  selectedGloss: StoryWordGloss | null;
  sentenceGlosses: StoryWordGloss[];
  sentenceTranslationNl: string;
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
  const isPreviouslyCompleted = useMemo(
    () => (story ? chapterStoryRepository.isStoryCompleted(story.id) : false),
    [story]
  );

  const [phase, setPhase] = useState<ChapterStoryPhase>("intro");
  const [readingMode, setReadingMode] = useState<StoryReadingMode>("reading");
  const [scriptMode, setScriptMode] = useState<ReadingScriptMode>(initialPrefs.scriptMode);
  const [playbackRate, setPlaybackRate] = useState<0.75 | 1.0>(initialPrefs.playbackRate);
  const [showAllPostReviewNl, setShowAllPostReviewNl] = useState(false);
  const [openPostReviewIds, setOpenPostReviewIds] = useState<Set<string>>(() => new Set());
  const [pausedSentenceIdx, setPausedSentenceIdx] = useState<number | null>(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [glossModal, setGlossModal] = useState<ActiveGlossModalState | null>(null);

  const [shuffledQuestions, setShuffledQuestions] = useState<ShuffledStoryQuestion[]>(() =>
    story ? buildShuffledStoryQuestions(story.questions) : []
  );
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answersByQuestionId, setAnswersByQuestionId] = useState<Record<string, string>>({});
  const [completionResult, setCompletionResult] = useState<StoryCompletionResult | null>(null);

  const isAutoPlayingRef = useRef(false);
  const activeSentenceIdxRef = useRef<number | null>(null);
  const pausedSentenceIdxRef = useRef<number | null>(null);
  const playbackRateRef = useRef<0.75 | 1.0>(playbackRate);
  const cardYMapRef = useRef<Record<number, number>>({});
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);

  const setActiveIdx = useCallback(
    (next: number | null | ((cur: number | null) => number | null)) => {
      activeSentenceIdxRef.current =
        typeof next === "function" ? next(activeSentenceIdxRef.current) : next;
    },
    []
  );

  const setPausedIdx = useCallback((next: number | null) => {
    pausedSentenceIdxRef.current = next;
    setPausedSentenceIdx(next);
  }, []);

  const playbackSnapshot = useSyncExternalStore(
    suraytAudio.subscribe,
    suraytAudio.getPlaybackState,
    suraytAudio.getPlaybackState
  );

  // Clear pausedSentenceIdx only if the main player itself transitioned away or returned to idle.
  useEffect(() => {
    const pausedIdx = pausedSentenceIdxRef.current;
    if (pausedIdx === null) return;
    const pausedModel = sentenceModels[pausedIdx];
    const pausedItemId = pausedModel ? `story_sent_${pausedModel.sentence.id}` : null;
    if (playbackSnapshot.activeItemId !== pausedItemId || playbackSnapshot.status === "idle") {
      setPausedIdx(null);
    }
  }, [playbackSnapshot.activeItemId, playbackSnapshot.status, sentenceModels, setPausedIdx]);

  const stopAndResetAudio = useCallback(() => {
    isAutoPlayingRef.current = false;
    setIsAutoPlaying(false);
    setActiveIdx(null);
    setPausedIdx(null);
    suraytAudio.stop();
  }, [setPausedIdx, setActiveIdx]);

  useFocusEffect(
    useCallback(() => {
      return () => {
        stopAndResetAudio();
      };
    }, [stopAndResetAudio])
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

  const playSentenceRef = useRef<(index: number, autoScroll: boolean) => void>(() => {});

  const playSentenceAt = useCallback(
    (index: number, autoScroll: boolean) => {
      const model = sentenceModels[index];
      if (!model?.sentence.audioUrl) {
        if (isAutoPlayingRef.current && index + 1 < sentenceModels.length) {
          playSentenceRef.current(index + 1, true);
        } else {
          isAutoPlayingRef.current = false;
          setIsAutoPlaying(false);
          setActiveIdx(null);
          setPausedIdx(null);
        }
        return;
      }

      const itemId = `story_sent_${model.sentence.id}`;
      const rate = playbackRateRef.current;

      setPausedIdx(null);
      setActiveIdx(index);
      if (autoScroll) {
        scrollToSentence(index);
      }

      void suraytAudio
        .playPronunciation(
          itemId,
          model.sentence.audioUrl,
          rate,
          model.sentence.audioAltUrl,
          () => {
            if (isAutoPlayingRef.current) {
              const nextIdx = index + 1;
              if (nextIdx < sentenceModels.length) {
                playSentenceRef.current(nextIdx, true);
              } else {
                isAutoPlayingRef.current = false;
                setIsAutoPlaying(false);
                setActiveIdx(null);
                setPausedIdx(null);
              }
            } else {
              setActiveIdx((cur) => (cur === index ? null : cur));
              setPausedIdx(null);
            }
          }
        )
        .then((started) => {
          if (!started && suraytAudio.getPlaybackState().status === "error") {
            isAutoPlayingRef.current = false;
            setIsAutoPlaying(false);
            setActiveIdx((cur) => (cur === index ? null : cur));
            setPausedIdx(null);
          }
        });
    },
    [sentenceModels, scrollToSentence, setPausedIdx, setActiveIdx]
  );

  useEffect(() => {
    playSentenceRef.current = playSentenceAt;
  }, [playSentenceAt]);

  const handleToggleSingleSentence = useCallback(
    (index: number) => {
      const model = sentenceModels[index];
      if (!model) return;
      const itemId = `story_sent_${model.sentence.id}`;
      const snapshot = suraytAudio.getPlaybackState();
      const action = resolveSingleItemToggleAction({
        targetItemId: itemId,
        activeAudioItemId: snapshot.activeItemId,
        audioStatus: snapshot.status,
      });

      if (action === "pause") {
        isAutoPlayingRef.current = false;
        setIsAutoPlaying(false);
        const paused = suraytAudio.pause();
        setPausedIdx(paused ? index : null);
        setActiveIdx(paused ? index : null);
        return;
      }

      if (action === "stop_loading") {
        stopAndResetAudio();
        return;
      }

      if (action === "resume_exact") {
        isAutoPlayingRef.current = false;
        setIsAutoPlaying(false);
        setPausedIdx(null);
        setActiveIdx(index);
        void suraytAudio.resume(playbackRateRef.current).then((ok) => {
          if (!ok) {
            playSentenceAt(index, false);
          }
        });
        return;
      }

      isAutoPlayingRef.current = false;
      setIsAutoPlaying(false);
      playSentenceAt(index, false);
    },
    [sentenceModels, playSentenceAt, setPausedIdx, stopAndResetAudio]
  );

  const handleToggleAutoPlay = useCallback(() => {
    if (sentenceModels.length === 0) return;
    const snapshot = suraytAudio.getPlaybackState();
    const pausedIdx = pausedSentenceIdxRef.current;
    const pausedModel = pausedIdx !== null ? sentenceModels[pausedIdx] : undefined;
    const pausedItemId = pausedModel ? `story_sent_${pausedModel.sentence.id}` : null;

    const currentActiveIdx = activeSentenceIdxRef.current;
    const action = resolveSequenceToggleAction({
      isAutoPlaying: isAutoPlayingRef.current,
      audioStatus: snapshot.status,
      activeAudioItemId: snapshot.activeItemId,
      pausedIndex: pausedIdx,
      pausedItemId,
      fallbackStartIndex: currentActiveIdx ?? 0,
      itemCount: sentenceModels.length,
    });

    if (action.type === "pause") {
      isAutoPlayingRef.current = false;
      setIsAutoPlaying(false);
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
      stopAndResetAudio();
      return;
    }

    if (action.type === "resume_exact" && pausedIdx !== null) {
      isAutoPlayingRef.current = true;
      setIsAutoPlaying(true);
      setPausedIdx(null);
      setActiveIdx(pausedIdx);
      scrollToSentence(pausedIdx);
      void suraytAudio.resume(playbackRateRef.current).then((ok) => {
        if (!ok && isAutoPlayingRef.current) {
          playSentenceAt(pausedIdx, true);
        }
      });
      return;
    }

    if (action.type === "play_from_index") {
      isAutoPlayingRef.current = true;
      setIsAutoPlaying(true);
      playSentenceAt(action.index, true);
    }
  }, [
    sentenceModels,
    playSentenceAt,
    scrollToSentence,
    setPausedIdx,
    setActiveIdx,
    stopAndResetAudio,
  ]);

  const handleTogglePlaybackRate = useCallback(() => {
    const nextRate: 0.75 | 1.0 = playbackRate === 1.0 ? 0.75 : 1.0;
    setPlaybackRate(nextRate);
    playbackRateRef.current = nextRate;
    studyContentRepository.setReadingPreferences({ playbackRate: nextRate });
    suraytAudio.setPlaybackRate(nextRate);
  }, [playbackRate]);

  const handleChangeScriptMode = useCallback((next: ReadingScriptMode) => {
    setScriptMode(next);
    studyContentRepository.setReadingPreferences({ scriptMode: next });
  }, []);

  const allPostReviewNlOpen =
    showAllPostReviewNl ||
    (sentenceModels.length > 0 && openPostReviewIds.size === sentenceModels.length);

  const handleToggleSentenceNl = useCallback(
    (sentenceId: string) => {
      if (readingMode !== "post_completion_review") return;
      if (showAllPostReviewNl) {
        setShowAllPostReviewNl(false);
        setOpenPostReviewIds(
          new Set(sentenceModels.map((m) => m.sentence.id).filter((id) => id !== sentenceId))
        );
        return;
      }
      setOpenPostReviewIds((prev) => {
        const next = new Set(prev);
        if (next.has(sentenceId)) {
          next.delete(sentenceId);
        } else {
          next.add(sentenceId);
        }
        return next;
      });
    },
    [readingMode, showAllPostReviewNl, sentenceModels]
  );

  const handleToggleAllPostReviewNl = useCallback(() => {
    if (allPostReviewNlOpen) {
      setShowAllPostReviewNl(false);
      setOpenPostReviewIds(new Set());
      return;
    }
    setShowAllPostReviewNl(true);
    setOpenPostReviewIds(new Set());
  }, [allPostReviewNlOpen]);

  const openGlossModal = useCallback(
    (
      sentenceId: string,
      selectedGloss: StoryWordGloss | null,
      sentenceGlosses: StoryWordGloss[],
      sentenceTranslationNl: string
    ) => {
      // Pause active sentence audio while inspecting a gloss so Resume picks up where the learner left off
      const snapshot = suraytAudio.getPlaybackState();
      if (snapshot.activeItemId?.startsWith("story_sent_")) {
        if (snapshot.status === "playing") {
          const playingIdx = sentenceModels.findIndex(
            (m) => `story_sent_${m.sentence.id}` === snapshot.activeItemId
          );
          isAutoPlayingRef.current = false;
          setIsAutoPlaying(false);
          const paused = suraytAudio.pause();
          if (paused && playingIdx >= 0) {
            setPausedIdx(playingIdx);
            setActiveIdx(playingIdx);
          }
        } else if (snapshot.status === "loading") {
          stopAndResetAudio();
        }
      }
      setGlossModal({ sentenceId, selectedGloss, sentenceGlosses, sentenceTranslationNl });
    },
    [sentenceModels, setPausedIdx, stopAndResetAudio]
  );

  const closeGlossModal = useCallback(() => {
    suraytAudio.stopPreview();
    setGlossModal(null);
  }, []);

  const startReading = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setReadingMode("reading");
    setPhase("read");
  }, []);

  const goToQuestions = useCallback(() => {
    Haptics.selectionAsync();
    stopAndResetAudio();
    setPhase("questions");
  }, [stopAndResetAudio]);

  const returnToStoryFromQuestions = useCallback(() => {
    Haptics.selectionAsync();
    setReadingMode("question_review");
    setPhase("read");
  }, []);

  const handleOpenPostCompletionReview = useCallback(() => {
    Haptics.selectionAsync();
    stopAndResetAudio();
    setReadingMode("post_completion_review");
    setShowAllPostReviewNl(true);
    setOpenPostReviewIds(new Set());
    setPhase("read");
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [stopAndResetAudio, scrollRef]);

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
    stopAndResetAudio();
    isSubmittingRef.current = false;
    setReadingMode("reading");
    setShowAllPostReviewNl(false);
    setOpenPostReviewIds(new Set());
    setAnswersByQuestionId({});
    setQuestionIndex(0);
    setCompletionResult(null);
    setShuffledQuestions(buildShuffledStoryQuestions(story.questions));
    setPhase("read");
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [story, stopAndResetAudio, scrollRef]);

  const correctAnswersCount = useMemo(
    () => shuffledQuestions.filter((q) => answersByQuestionId[q.id] === q.correctOptionNl).length,
    [shuffledQuestions, answersByQuestionId]
  );

  return {
    story,
    sentenceModels,
    isPreviouslyCompleted,
    phase,
    readingMode,
    scriptMode,
    playbackRate,
    showAllPostReviewNl,
    openPostReviewIds,
    allPostReviewNlOpen,
    pausedSentenceIdx,
    isAutoPlaying,
    playbackSnapshot,
    glossModal,
    shuffledQuestions,
    questionIndex,
    answersByQuestionId,
    correctAnswersCount,
    completionResult,
    registerSentenceCardY,
    handleToggleSingleSentence,
    handleToggleAutoPlay,
    handleTogglePlaybackRate,
    handleChangeScriptMode,
    handleToggleSentenceNl,
    handleToggleAllPostReviewNl,
    openGlossModal,
    closeGlossModal,
    startReading,
    goToQuestions,
    returnToStoryFromQuestions,
    handleOpenPostCompletionReview,
    handleSelectAnswer,
    handleAdvanceQuestion,
    handleRestartStory,
  };
}

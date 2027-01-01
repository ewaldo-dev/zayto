import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ScrollView } from "react-native";
import { useFocusEffect } from "expo-router";
import { isEarnedResult } from "../../../core/progress/earnedResult";
import { triggerImpactHaptic, triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import {
  chapterStoryRepository,
  ReadingScriptMode,
  StoryCompletionResult,
  StoryWordGloss,
  studyContentRepository,
} from "../../../core/db/repositories";
import { endSession } from "../../../engine/sessionFeedback";
import { recordStoryCompletionRewards } from "../../../engine/tracker";
import { useAnswerFeedback } from "../../../hooks/useAnswerFeedback";
import { useAudioSequencePlayer } from "../../../hooks/useAudioSequencePlayer";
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
  const [showAllPostReviewNl, setShowAllPostReviewNl] = useState(false);
  const [openPostReviewIds, setOpenPostReviewIds] = useState<Set<string>>(() => new Set());
  const [glossModal, setGlossModal] = useState<ActiveGlossModalState | null>(null);

  const [shuffledQuestions, setShuffledQuestions] = useState<ShuffledStoryQuestion[]>(() =>
    story ? buildShuffledStoryQuestions(story.questions) : []
  );
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answersByQuestionId, setAnswersByQuestionId] = useState<Record<string, string>>({});
  const [completionResult, setCompletionResult] = useState<StoryCompletionResult | null>(null);

  const { answered, completed, reset: resetFeedback, hasRightAnswer } = useAnswerFeedback();

  const cardYMapRef = useRef<Record<number, number>>({});
  const isSubmittingRef = useRef(false);
  const answersByQuestionIdRef = useRef<Record<string, string>>({});
  const prevStoryIdRef = useRef<string | undefined>(story?.id);

  useEffect(() => {
    if (prevStoryIdRef.current === story?.id) return;
    prevStoryIdRef.current = story?.id;
    cardYMapRef.current = {};
    isSubmittingRef.current = false;
    answersByQuestionIdRef.current = {};
    setPhase("intro");
    setReadingMode("reading");
    setShowAllPostReviewNl(false);
    setOpenPostReviewIds(new Set());
    setGlossModal(null);
    setShuffledQuestions(story ? buildShuffledStoryQuestions(story.questions) : []);
    setQuestionIndex(0);
    setAnswersByQuestionId({});
    setCompletionResult(null);
    resetFeedback();
  }, [story, resetFeedback]);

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

  const audioItems = useMemo(
    () =>
      sentenceModels.map((model) => ({
        itemId: `story_sent_${model.sentence.id}`,
        audioUrl: model.sentence.audioUrl,
        audioAltUrl: model.sentence.audioAltUrl,
      })),
    [sentenceModels]
  );

  const player = useAudioSequencePlayer({
    items: audioItems,
    resetKey: story?.id ?? null,
    initialRate: initialPrefs.playbackRate,
    onRateChange: (rate) => {
      studyContentRepository.setReadingPreferences({ playbackRate: rate as 0.75 | 1.0 });
    },
    onItemStart: (index, _mode, autoAdvance) => {
      if (autoAdvance) {
        scrollToSentence(index);
      }
    },
  });

  const {
    playbackSnapshot,
    pausedIdx: pausedSentenceIdx,
    isAutoPlaying,
    rate: playbackRate,
    toggleSingle,
    toggleSequence: handleToggleAutoPlay,
    toggleRate: handleTogglePlaybackRate,
    pauseActive,
    stopPreview,
    stop: stopAndResetAudio,
  } = player;

  const handleToggleSingleSentence = useCallback(
    (index: number) => {
      toggleSingle(index);
    },
    [toggleSingle]
  );

  useFocusEffect(
    useCallback(() => {
      return () => {
        stopAndResetAudio();
      };
    }, [stopAndResetAudio])
  );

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
      pauseActive();
      setGlossModal({ sentenceId, selectedGloss, sentenceGlosses, sentenceTranslationNl });
    },
    [pauseActive]
  );

  const closeGlossModal = useCallback(() => {
    stopPreview();
    setGlossModal(null);
  }, [stopPreview]);

  const startReading = useCallback(() => {
    triggerImpactHaptic("light");
    setReadingMode("reading");
    setPhase("read");
  }, []);

  const goToQuestions = useCallback(() => {
    triggerSelectionHaptic();
    stopAndResetAudio();
    if (readingMode === "reading") completed();
    setPhase("questions");
  }, [stopAndResetAudio, readingMode, completed]);

  const returnToStoryFromQuestions = useCallback(() => {
    triggerSelectionHaptic();
    setReadingMode("question_review");
    setPhase("read");
  }, []);

  const handleOpenPostCompletionReview = useCallback(() => {
    triggerSelectionHaptic();
    stopAndResetAudio();
    setReadingMode("post_completion_review");
    setShowAllPostReviewNl(true);
    setOpenPostReviewIds(new Set());
    setPhase("read");
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [stopAndResetAudio, scrollRef]);

  const handleSelectAnswer = useCallback(
    (questionId: string, optionNl: string) => {
      if (answersByQuestionIdRef.current[questionId]) return;
      const question = shuffledQuestions.find((q) => q.id === questionId);
      answered(question?.correctOptionNl === optionNl);
      const next = { ...answersByQuestionIdRef.current, [questionId]: optionNl };
      answersByQuestionIdRef.current = next;
      setAnswersByQuestionId(next);
    },
    [answered, shuffledQuestions]
  );

  const handleAdvanceQuestion = useCallback(() => {
    if (!story) return;
    if (questionIndex + 1 < shuffledQuestions.length) {
      triggerSelectionHaptic();
      setQuestionIndex((prev) => prev + 1);
      return;
    }

    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;

    const total = shuffledQuestions.length;
    const latestAnswers = answersByQuestionIdRef.current;
    const correctCount = shuffledQuestions.filter(
      (q) => latestAnswers[q.id] === q.correctOptionNl
    ).length;
    const scorePct = total > 0 ? Math.round((correctCount / total) * 100) : 100;

    try {
      const result = chapterStoryRepository.recordStoryCompletionWithXp(story.id, scorePct, 25);
      recordStoryCompletionRewards();
      setCompletionResult(result);
      endSession(isEarnedResult(correctCount, total));
      setPhase("complete");
    } catch (err) {
      isSubmittingRef.current = false;
      throw err;
    }
  }, [story, questionIndex, shuffledQuestions]);

  const handleRestartStory = useCallback(() => {
    if (!story) return;
    triggerSelectionHaptic();
    stopAndResetAudio();
    isSubmittingRef.current = false;
    answersByQuestionIdRef.current = {};
    setReadingMode("reading");
    setShowAllPostReviewNl(false);
    setOpenPostReviewIds(new Set());
    setAnswersByQuestionId({});
    setQuestionIndex(0);
    setCompletionResult(null);
    setShuffledQuestions(buildShuffledStoryQuestions(story.questions));
    resetFeedback();
    setPhase("read");
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [story, stopAndResetAudio, scrollRef, resetFeedback]);

  const correctAnswersCount = useMemo(
    () => shuffledQuestions.filter((q) => answersByQuestionId[q.id] === q.correctOptionNl).length,
    [shuffledQuestions, answersByQuestionId]
  );

  const answeredCount = Object.keys(answersByQuestionId).length;
  const sessionSoFar = {
    firstTryCorrect: correctAnswersCount,
    firstTryTotal: answeredCount,
    spokenCount: 0,
    hasRightAnswer,
  };

  return {
    hasSessionProgress: phase === "questions" && answeredCount > 0,
    sessionSoFar,
    story,
    sentenceModels,
    isPreviouslyCompleted,
    phase,
    readingMode,
    scriptMode,
    playbackRate: playbackRate as 0.75 | 1.0,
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

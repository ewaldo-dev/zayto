import { useCallback, useEffect, useRef, useState } from "react";
import {
  alphabetRepository,
  analyticsRepository,
  missedWordsRepository,
  wordRepository,
} from "../../../core/db/repositories";
import { isEarnedResult } from "../../../core/progress/earnedResult";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { convertWordWriteStepToFallback } from "../../../engine/lessonSession";
import { suraytAudio } from "../../../engine/audio";
import { resolveRoundBonusXp } from "../../../engine/levels";
import { endSession } from "../../../engine/sessionFeedback";
import { recordExerciseAttempt, recordLessonCompletion } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { FinalizeAnswerContext, useQuizStepState } from "../../quiz/hooks/useQuizStepState";
import {
  clearActiveStudyContext,
  setActiveStudyContext,
} from "../../feedback/model/breadcrumbTracker";
import {
  buildMixedReviewBatch,
  getReviewStepItemId,
  isScriptReviewStep,
  ReviewSessionMode,
  ReviewStep,
} from "../model/reviewBatchBuilder";
import { resolvePlannedReviewCounts } from "../model/reviewDueModel";

export type { ReviewSessionMode } from "../model/reviewBatchBuilder";

const NO_WORDS: readonly string[] = [];

interface InitialReviewBatch {
  steps: ReviewStep[];
  wordCount: number;
  scriptCount: number;
}

function buildInitialBatch(
  mode: ReviewSessionMode,
  silentMode: boolean,
  writingMuted: boolean,
  missedWordIds: readonly string[]
): InitialReviewBatch {
  const pool = wordRepository.getDistractorPool(80);

  if (mode !== "due") {
    const cards = missedWordIds.length
      ? analyticsRepository.getReviewCardsByIds(missedWordIds)
      : mode === "struggle"
        ? analyticsRepository.getStruggleReviewCards(10)
        : analyticsRepository.getLearnedPracticeQueue(10);
    const result = buildMixedReviewBatch({
      mode,
      silentMode,
      writingMuted,
      wordDue: cards.length,
      scriptDue: 0,
      wordCards: cards,
      scriptCards: [],
      wordPool: pool,
      allLetters: [],
      allVowels: [],
      planned: { wordCount: cards.length, scriptCount: 0, totalCount: cards.length },
    });
    return { steps: result.steps, wordCount: result.wordCount, scriptCount: result.scriptCount };
  }

  const wordDue = analyticsRepository.countDueWords();
  const scriptDue = analyticsRepository.getDueScriptReviewCount();
  const planned = resolvePlannedReviewCounts(wordDue, scriptDue);
  const wordCards = analyticsRepository.getDueReviewQueue(planned.wordCount);
  const scriptCards =
    planned.scriptCount > 0 ? analyticsRepository.getDueScriptReviewQueue(planned.scriptCount) : [];
  const result = buildMixedReviewBatch({
    mode,
    silentMode,
    writingMuted,
    wordDue,
    scriptDue,
    wordCards,
    scriptCards,
    wordPool: pool,
    allLetters: scriptCards.length ? alphabetRepository.getAllLetters("syriac") : [],
    allVowels: scriptCards.length ? alphabetRepository.getAllVowels() : [],
    planned,
  });
  return { steps: result.steps, wordCount: result.wordCount, scriptCount: result.scriptCount };
}

/** `missedWordIds` makes it a mistakes round: only these words, and correct answers recover them. */
export function useReviewSessionController(
  mode: ReviewSessionMode,
  silentModeParam?: boolean,
  missedWordIds: readonly string[] = NO_WORDS
) {
  const silentMode = silentModeParam ?? useAppStore.getState().reviewSilentMode;
  const [writingMutedForSession, setWritingMutedForSession] = useState(false);
  const routeKey = `${mode}|${silentMode}|${missedWordIds.join()}`;

  const [batchMeta, setBatchMeta] = useState<{
    steps: ReviewStep[];
    initialCardCount: number;
    initialWordCount: number;
    initialScriptCount: number;
  }>(() => {
    const initial = buildInitialBatch(mode, silentMode, false, missedWordIds);
    return {
      steps: initial.steps,
      initialCardCount: initial.steps.length,
      initialWordCount: initial.wordCount,
      initialScriptCount: initial.scriptCount,
    };
  });
  const { steps, initialCardCount, initialWordCount, initialScriptCount } = batchMeta;
  const setSteps = useCallback((updater: (prev: ReviewStep[]) => ReviewStep[]) => {
    setBatchMeta((prev) => ({ ...prev, steps: updater(prev.steps) }));
  }, []);
  const [currentIdx, setCurrentIdx] = useState(0);

  const [isCompleted, setIsCompleted] = useState(false);
  const [resolvedCardCount, setResolvedCardCount] = useState(0);
  const [firstTryTotal, setFirstTryTotal] = useState(0);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [remainingWordDueCount, setRemainingWordDueCount] = useState(0);
  const [remainingScriptDueCount, setRemainingScriptDueCount] = useState(0);

  const retriedItemIdsRef = useRef<Set<string>>(new Set());
  const isFinishingRef = useRef(false);
  const lastAdvancedStepRef = useRef<string | null>(null);
  const mountedRouteKeyRef = useRef(routeKey);

  const currentStep = steps[currentIdx] ?? null;
  const currentWordStep = currentStep && !isScriptReviewStep(currentStep) ? currentStep : null;

  const handleAnswerFinalized = useCallback(
    (ctx: FinalizeAnswerContext) => {
      if (!currentStep) return;
      const isRetry = Boolean(currentStep.isRetry);

      if (!isRetry) {
        setFirstTryTotal((n) => n + 1);
        if (ctx.isCorrect) {
          setFirstTryCorrect((n) => n + 1);
        }
      }

      if (!ctx.isCorrect) {
        // Queue max 1 in-session retry at the end of the round
        const itemId = getReviewStepItemId(currentStep);
        if (!isRetry && !retriedItemIdsRef.current.has(itemId)) {
          retriedItemIdsRef.current.add(itemId);
          setSteps((prev) => [
            ...prev,
            {
              ...currentStep,
              stepKey: `${currentStep.stepKey}_retry`,
              isRetry: true,
            } as ReviewStep,
          ]);
        } else {
          setResolvedCardCount((n) => n + 1);
        }
      } else {
        setResolvedCardCount((n) => n + 1);
      }

      if (!silentMode) {
        if (isScriptReviewStep(currentStep)) {
          if (currentStep.audioUrl || currentStep.audioAltUrl) {
            suraytAudio.playPronunciation(
              currentStep.itemId,
              currentStep.audioUrl,
              1.0,
              currentStep.audioAltUrl,
              { haptic: false }
            );
          }
        } else {
          suraytAudio.playPronunciation(
            currentStep.word.id,
            currentStep.word.audioUrl,
            1.0,
            currentStep.word.audioAltUrl,
            { haptic: false }
          );
        }
      }
    },
    [currentStep, silentMode, setSteps]
  );

  const persistAnswer = useCallback(
    async (ctx: FinalizeAnswerContext) => {
      if (!currentStep) return 0;
      const isRetry = Boolean(currentStep.isRetry);
      const res = isScriptReviewStep(currentStep)
        ? await recordExerciseAttempt({
            itemId: currentStep.itemId,
            itemType: currentStep.itemType,
            skillPillar: currentStep.skillPillar,
            isCorrect: ctx.isCorrect,
            responseTimeMs: ctx.responseTimeMs,
            wasAssisted: ctx.wasAssisted,
            isRetry,
            immediateLevelUpModal: false,
          })
        : await recordExerciseAttempt({
            itemId: currentStep.word.id,
            skillPillar: currentStep.skillPillar,
            isCorrect: ctx.isCorrect,
            responseTimeMs: ctx.responseTimeMs,
            wasAssisted: ctx.wasAssisted,
            isRetry,
            immediateLevelUpModal: false,
          });
      if (missedWordIds.length && ctx.isCorrect && !isScriptReviewStep(currentStep)) {
        try {
          missedWordsRepository.markRecovered(currentStep.word.id);
        } catch {
          // The answer itself is saved; the word is only offered once more today.
        }
      }
      return res.xpEarned;
    },
    [currentStep, missedWordIds]
  );

  const quizState = useQuizStepState({
    hasActiveStep: Boolean(currentStep),
    minResponseTimeMs: 300,
    onAnswerFinalized: handleAnswerFinalized,
    persistAnswer,
  });
  const { resetSessionAnswerState, resetStepAnswerState, markStepStarted, markAudioAutoplayed } =
    quizState;

  useEffect(() => {
    if (isCompleted || !currentWordStep) {
      clearActiveStudyContext();
      return;
    }
    setActiveStudyContext({
      wordId: currentWordStep.word.id,
      stepType: currentWordStep.type,
    });
    return () => {
      clearActiveStudyContext();
    };
  }, [isCompleted, currentWordStep]);

  // Also runs before the next step autoplays, so a clip never plays on into another question.
  useEffect(() => {
    return () => {
      suraytAudio.stop();
    };
  }, [currentIdx, isCompleted]);

  useEffect(() => {
    if (!currentStep || isCompleted) return;
    markStepStarted();
    if (!silentMode && currentWordStep) {
      if (currentWordStep.type === "audio_only" || currentWordStep.type === "surayt_to_nl") {
        markAudioAutoplayed();
        suraytAudio.playPronunciation(
          currentWordStep.word.id,
          currentWordStep.word.audioUrl,
          1.0,
          currentWordStep.word.audioAltUrl,
          { haptic: false }
        );
      }
    } else if (
      !silentMode &&
      isScriptReviewStep(currentStep) &&
      currentStep.questionType === "audio_to_serto" &&
      (currentStep.audioUrl || currentStep.audioAltUrl)
    ) {
      markAudioAutoplayed();
      suraytAudio.playPronunciation(
        currentStep.itemId,
        currentStep.audioUrl,
        1.0,
        currentStep.audioAltUrl,
        { haptic: false }
      );
    }
  }, [currentStep, currentWordStep, isCompleted, silentMode, markStepStarted, markAudioAutoplayed]);

  const startNewRound = useCallback(() => {
    const next = buildInitialBatch(mode, silentMode, writingMutedForSession, missedWordIds);
    retriedItemIdsRef.current = new Set();
    isFinishingRef.current = false;
    lastAdvancedStepRef.current = null;
    setBatchMeta({
      steps: next.steps,
      initialCardCount: next.steps.length,
      initialWordCount: next.wordCount,
      initialScriptCount: next.scriptCount,
    });
    setCurrentIdx(0);
    setResolvedCardCount(0);
    setIsCompleted(false);
    setFirstTryTotal(0);
    setFirstTryCorrect(0);
    setRemainingWordDueCount(0);
    setRemainingScriptDueCount(0);
    resetSessionAnswerState();
  }, [mode, silentMode, writingMutedForSession, missedWordIds, resetSessionAnswerState]);

  useEffect(() => {
    if (mountedRouteKeyRef.current === routeKey) {
      return;
    }
    mountedRouteKeyRef.current = routeKey;
    startNewRound();
  }, [routeKey, startNewRound]);

  const handleSkipWritingSession = () => {
    setWritingMutedForSession(true);
    setSteps((prev) =>
      prev.map((step, idx) => {
        if (idx < currentIdx || isScriptReviewStep(step) || step.type !== "word_write") {
          return step;
        }
        return convertWordWriteStepToFallback(step);
      })
    );
  };

  const handleUnmuteWritingSession = () => {
    setWritingMutedForSession(false);
  };

  const handleNext = async () => {
    triggerSelectionHaptic();
    if (currentIdx + 1 < steps.length) {
      const stepId = `${currentIdx}_${steps[currentIdx]?.stepKey ?? ""}`;
      if (lastAdvancedStepRef.current === stepId) return;
      lastAdvancedStepRef.current = stepId;
      setCurrentIdx((n) => n + 1);
      resetStepAnswerState();
      return;
    }

    if (isFinishingRef.current) return;
    isFinishingRef.current = true;

    try {
      await quizState.waitForInFlightAnswer();

      // Complete round cleanly with bonus XP and summary view (never infinite loop)
      try {
        const bonusXp = resolveRoundBonusXp(firstTryCorrect, firstTryTotal);
        await recordLessonCompletion(bonusXp);
        quizState.addSessionXp(bonusXp);
      } catch {
        // Ignore transient XP bonus errors
      }
      endSession(isEarnedResult(firstTryCorrect, firstTryTotal));
      try {
        setRemainingWordDueCount(analyticsRepository.countDueWords());
        setRemainingScriptDueCount(analyticsRepository.getDueScriptReviewCount());
      } catch {
        setRemainingWordDueCount(0);
        setRemainingScriptDueCount(0);
      }
      setIsCompleted(true);
    } finally {
      isFinishingRef.current = false;
    }
  };

  const exitItemLabel =
    initialWordCount > 0 && initialScriptCount > 0
      ? "woorden en tekens"
      : initialScriptCount > 0
        ? "tekens"
        : "woorden";
  const exitMessage = `Je beantwoorde ${exitItemLabel} blijven bewaard.`;
  const hasSessionProgress = !isCompleted && firstTryTotal > 0;

  const accuracy = firstTryTotal > 0 ? Math.round((firstTryCorrect / firstTryTotal) * 100) : 100;

  return {
    steps,
    initialCardCount,
    resolvedCardCount,
    initialWordCount,
    initialScriptCount,
    currentIdx,
    currentStep,
    selectedOptionId: quizState.selectedOptionId,
    isAnswered: quizState.isAnswered,
    isLastCorrect: quizState.isLastCorrect,
    feedbackNote: quizState.feedbackNote,
    lastEarnedXp: quizState.lastEarnedXp,
    latinHintRevealed: quizState.latinHintRevealed,
    revealLatinHint: quizState.revealLatinHint,
    markManualPlay: quizState.markManualPlay,
    writingMutedForSession,
    isCompleted,
    accuracy,
    sessionXp: quizState.sessionXp,
    remainingWordDueCount,
    remainingScriptDueCount,
    handleSelectOption: quizState.handleSelectOption,
    handleTypingSubmit: quizState.handleTypingSubmit,
    handleTileSubmit: quizState.handleTileSubmit,
    handleCheckAnswered: quizState.handleCheckAnswered,
    handleWritingComplete: quizState.handleWritingComplete,
    handleSkipWritingSession,
    handleUnmuteWritingSession,
    handleNext,
    startNewRound,
    hasSessionProgress,
    exitMessage,
  };
}

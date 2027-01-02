import { useCallback, useEffect, useRef, useState } from "react";
import { analyticsRepository, missedWordsRepository } from "../../../core/db/repositories";
import { isEarnedResult } from "../../../core/progress/earnedResult";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { convertWordWriteStepToFallback } from "../../../engine/lessonSession";
import { suraytAudio } from "../../../engine/audio";
import { resolveRoundBonusXp } from "../../../engine/levels";
import { endSession } from "../../../engine/sessionFeedback";
import { recordExerciseAttempt, recordLessonCompletion, recordParadigmTurn } from "../../../engine/tracker";
import { useAnswerFeedback } from "../../../hooks/useAnswerFeedback";
import { useAppStore } from "../../../store/useAppStore";
import {
  evaluateParadigmSrsTurn,
  type ParadigmQuestionOutcome,
} from "../../paradigms/model/paradigmGradingModel";
import type { ParadigmStepFeedback } from "../../paradigms/model/paradigmPracticeMachine";
import { FinalizeAnswerContext, useQuizStepState } from "../../quiz/hooks/useQuizStepState";
import {
  clearActiveStudyContext,
  setActiveStudyContext,
} from "../../feedback/model/breadcrumbTracker";
import {
  getReviewStepItemId,
  isParadigmReviewStep,
  isScriptReviewStep,
  type ParadigmReviewQuestionStep,
  ReviewSessionMode,
  ReviewStep,
} from "../model/reviewBatchBuilder";
import { loadReviewBatch } from "../model/reviewBatchLoader";

const NO_WORDS: readonly string[] = [];

/** `missedWordIds` are the words of the `missed` mode; correct answers there recover them. */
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
    initialParadigmCount: number;
  }>(() => {
    const initial = loadReviewBatch(mode, silentMode, false, missedWordIds);
    return {
      steps: initial.steps,
      initialCardCount: initial.steps.length,
      initialWordCount: initial.wordCount,
      initialScriptCount: initial.scriptCount,
      initialParadigmCount: initial.paradigmCount,
    };
  });
  const { steps, initialCardCount, initialWordCount, initialScriptCount, initialParadigmCount } =
    batchMeta;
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
  const [remainingParadigmDueCount, setRemainingParadigmDueCount] = useState(0);
  const [paradigmFeedback, setParadigmFeedback] = useState<ParadigmStepFeedback | null>(null);

  const paradigmAnswerSounds = useAnswerFeedback();
  const paradigmAccRef = useRef<
    Map<
      string,
      {
        outcomes: ParadigmQuestionOutcome[];
        formOutcomes: { person: string; isCorrect: boolean }[];
        startedAtMs: number;
      }
    >
  >(new Map());
  const paradigmInFlightRef = useRef<Promise<unknown>>(Promise.resolve());

  const retriedItemIdsRef = useRef<Set<string>>(new Set());
  const isFinishingRef = useRef(false);
  const lastAdvancedStepRef = useRef<string | null>(null);
  const mountedRouteKeyRef = useRef(routeKey);

  const currentStep = steps[currentIdx] ?? null;
  const currentWordStep =
    currentStep && !isScriptReviewStep(currentStep) && !isParadigmReviewStep(currentStep)
      ? currentStep
      : null;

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
        } else if (!isParadigmReviewStep(currentStep)) {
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
      if (!currentStep || isParadigmReviewStep(currentStep)) return 0;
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
      if (mode === "missed" && ctx.isCorrect && !isScriptReviewStep(currentStep)) {
        try {
          missedWordsRepository.markRecovered(currentStep.word.id);
        } catch {
          // The answer itself is saved; the word is only offered once more today.
        }
      }
      return res.xpEarned;
    },
    [currentStep, mode]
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

  const handleParadigmAnswer = useCallback(
    (payload: ParadigmStepFeedback) => {
      if (!currentStep || !isParadigmReviewStep(currentStep) || paradigmFeedback !== null) return;
      const step: ParadigmReviewQuestionStep = currentStep;
      paradigmAnswerSounds.answered(payload.isCorrect);
      setParadigmFeedback(payload);
      setFirstTryTotal((n) => n + 1);
      if (payload.isCorrect) setFirstTryCorrect((n) => n + 1);
      setResolvedCardCount((n) => n + 1);

      const existing = paradigmAccRef.current.get(step.paradigmId) ?? {
        outcomes: [],
        formOutcomes: [],
        startedAtMs: Date.now(),
      };
      existing.outcomes.push({
        skill: step.question.skill,
        firstTryCorrect: payload.isCorrect,
      });
      existing.formOutcomes.push({
        person: step.question.targetForm.person,
        isCorrect: payload.isCorrect,
      });
      paradigmAccRef.current.set(step.paradigmId, existing);

      // Only book the 1 SRS card atomically once the last question of the paradigm group finishes.
      if (step.isLastInGroup) {
        paradigmAccRef.current.delete(step.paradigmId);
        const turnOutcome = evaluateParadigmSrsTurn(step.entry.forms.length, existing.outcomes);
        const xpEarned = existing.outcomes.filter((o) => o.firstTryCorrect).length * 5;
        const elapsedMs = Math.max(1000, Date.now() - existing.startedAtMs);
        paradigmInFlightRef.current = recordParadigmTurn({
          paradigmId: step.paradigmId,
          rating: turnOutcome.rating,
          isCardCorrect: turnOutcome.isCardCorrect,
          passedPillars: turnOutcome.passedPillars,
          formOutcomes: existing.formOutcomes,
          responseTimeMs: elapsedMs,
          xpEarned,
          isLessonCompletion: false,
          immediateLevelUpModal: false,
        }).then((res) => {
          if (res.xpEarned > 0) quizState.addSessionXp(res.xpEarned);
        });
      }
    },
    [currentStep, paradigmAnswerSounds, paradigmFeedback, quizState]
  );

  const startNewRound = useCallback(() => {
    const next = loadReviewBatch(mode, silentMode, writingMutedForSession, missedWordIds);
    retriedItemIdsRef.current = new Set();
    paradigmAccRef.current.clear();
    isFinishingRef.current = false;
    lastAdvancedStepRef.current = null;
    setBatchMeta({
      steps: next.steps,
      initialCardCount: next.steps.length,
      initialWordCount: next.wordCount,
      initialScriptCount: next.scriptCount,
      initialParadigmCount: next.paradigmCount,
    });
    setCurrentIdx(0);
    setResolvedCardCount(0);
    setIsCompleted(false);
    setFirstTryTotal(0);
    setFirstTryCorrect(0);
    setRemainingWordDueCount(0);
    setRemainingScriptDueCount(0);
    setRemainingParadigmDueCount(0);
    setParadigmFeedback(null);
    paradigmAnswerSounds.reset();
    resetSessionAnswerState();
  }, [mode, silentMode, writingMutedForSession, missedWordIds, paradigmAnswerSounds, resetSessionAnswerState]);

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
        if (
          idx < currentIdx ||
          isScriptReviewStep(step) ||
          isParadigmReviewStep(step) ||
          step.type !== "word_write"
        ) {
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
      setParadigmFeedback(null);
      resetStepAnswerState();
      return;
    }

    if (isFinishingRef.current) return;
    isFinishingRef.current = true;

    try {
      await Promise.all([quizState.waitForInFlightAnswer(), paradigmInFlightRef.current]);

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
        setRemainingParadigmDueCount(analyticsRepository.getDueParadigmReviewCount());
      } catch {
        setRemainingWordDueCount(0);
        setRemainingScriptDueCount(0);
        setRemainingParadigmDueCount(0);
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

  const sessionSoFar = {
    firstTryCorrect,
    firstTryTotal,
    spokenCount: 0,
    hasRightAnswer: quizState.hasRightAnswer || paradigmAnswerSounds.hasRightAnswer,
    waitForAnswers: async () => {
      await Promise.all([quizState.waitForInFlightAnswer(), paradigmInFlightRef.current]);
    },
  };

  const accuracy = firstTryTotal > 0 ? Math.round((firstTryCorrect / firstTryTotal) * 100) : 100;

  return {
    steps,
    initialCardCount,
    resolvedCardCount,
    initialWordCount,
    initialScriptCount,
    initialParadigmCount,
    currentIdx,
    currentStep,
    selectedOptionId: quizState.selectedOptionId,
    isAnswered: quizState.isAnswered,
    paradigmFeedback,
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
    remainingParadigmDueCount,
    handleSelectOption: quizState.handleSelectOption,
    handleTypingSubmit: quizState.handleTypingSubmit,
    handleTileSubmit: quizState.handleTileSubmit,
    handleCheckAnswered: quizState.handleCheckAnswered,
    handleWritingComplete: quizState.handleWritingComplete,
    handleParadigmAnswer,
    handleSkipWritingSession,
    handleUnmuteWritingSession,
    handleNext,
    startNewRound,
    hasSessionProgress,
    sessionSoFar,
    exitMessage,
  };
}

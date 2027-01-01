import { useCallback, useEffect, useRef, useState } from "react";
import { PhoneticTypingResult } from "../../../engine/suraytLinguistics";
import { AnsweredOptions, useAnswerFeedback } from "../../../hooks/useAnswerFeedback";
import { QuizOptionItem } from "../components/QuizOptionList";
import type { AnswerNote } from "../model/quizFeedbackSolution";
import { useAnswerAssistance } from "./useAnswerAssistance";

/**
 * Narrow structural type matching `WritingExerciseOutcome` without importing
 * across feature boundaries from `features/writing/`.
 */
export interface QuizWritingOutcome {
  passed: boolean;
  score?: number;
  wasAssisted?: boolean;
  feedbackNl?: string;
}

export interface FinalizeAnswerContext {
  isCorrect: boolean;
  responseTimeMs: number;
  wasAssisted: boolean;
}

export interface UseQuizStepStateOptions {
  hasActiveStep: boolean;
  minResponseTimeMs?: number;
  /**
   * Runs synchronously after answer state is locked and before `persistAnswer` is awaited.
   * Use for retry-step queueing and immediate counters so fast "Volgende" taps cannot race.
   */
  onAnswerFinalized?: (ctx: FinalizeAnswerContext) => void;
  /** Persists the attempt and resolves to the earned XP for this step. */
  persistAnswer: (ctx: FinalizeAnswerContext) => Promise<number>;
}

/**
 * Shared step-level quiz answer state machine for lesson and review sessions.
 *
 * Concurrency invariants:
 * - `isAnsweredRef` blocks double taps synchronously within a single render frame.
 * - `stepTokenRef` and `sessionTokenRef` drop stale async XP updates after step/session transitions.
 * - `inFlightPromisesRef` tracks every active persistence promise so round completion waits for all writes.
 */
export function useQuizStepState({
  hasActiveStep,
  minResponseTimeMs = 0,
  onAnswerFinalized,
  persistAnswer,
}: UseQuizStepStateOptions) {
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [isLastCorrect, setIsLastCorrect] = useState<boolean | null>(null);
  const [feedbackNote, setFeedbackNote] = useState<AnswerNote | null>(null);
  const [lastEarnedXp, setLastEarnedXp] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [latinHintRevealed, setLatinHintRevealed] = useState(false);

  const { resetAssistance, markHintUsed, markAudioAutoplayed, markManualPlay, getWasAssisted } =
    useAnswerAssistance();
  const {
    answered: giveAnswerFeedback,
    completed: completeStep,
    reset: resetAnswerFeedback,
    hasRightAnswer,
  } = useAnswerFeedback();

  const isAnsweredRef = useRef(false);
  const stepStartRef = useRef(0);
  const stepTokenRef = useRef(0);
  const sessionTokenRef = useRef(0);
  const inFlightPromisesRef = useRef<Set<Promise<void>>>(new Set());
  const onAnswerFinalizedRef = useRef(onAnswerFinalized);
  const persistAnswerRef = useRef(persistAnswer);

  useEffect(() => {
    onAnswerFinalizedRef.current = onAnswerFinalized;
  }, [onAnswerFinalized]);

  useEffect(() => {
    persistAnswerRef.current = persistAnswer;
  }, [persistAnswer]);

  const markStepStarted = useCallback(() => {
    stepStartRef.current = Date.now();
  }, []);

  const resetStepAnswerState = useCallback(() => {
    isAnsweredRef.current = false;
    stepTokenRef.current += 1;
    stepStartRef.current = Date.now();
    setSelectedOptionId(null);
    setIsAnswered(false);
    setIsLastCorrect(null);
    setFeedbackNote(null);
    setLastEarnedXp(0);
    setLatinHintRevealed(false);
    resetAssistance();
  }, [resetAssistance]);

  const resetSessionAnswerState = useCallback(() => {
    isAnsweredRef.current = false;
    sessionTokenRef.current += 1;
    stepTokenRef.current += 1;
    stepStartRef.current = Date.now();
    setSelectedOptionId(null);
    setIsAnswered(false);
    setIsLastCorrect(null);
    setFeedbackNote(null);
    setLastEarnedXp(0);
    setSessionXp(0);
    setLatinHintRevealed(false);
    resetAssistance();
    resetAnswerFeedback();
  }, [resetAssistance, resetAnswerFeedback]);

  const revealLatinHint = useCallback(() => {
    markHintUsed();
    setLatinHintRevealed(true);
  }, [markHintUsed]);

  const addSessionXp = useCallback((delta: number) => {
    if (delta > 0) {
      setSessionXp((prev) => prev + delta);
    }
  }, []);

  const waitForInFlightAnswer = useCallback(async () => {
    while (inFlightPromisesRef.current.size > 0) {
      const pending = Array.from(inFlightPromisesRef.current);
      await Promise.allSettled(pending);
    }
  }, []);

  const finalizeAnswer = useCallback(
    async (isCorrect: boolean, note?: AnswerNote | null, feedback?: AnsweredOptions) => {
      if (!hasActiveStep || isAnsweredRef.current) return;
      isAnsweredRef.current = true;

      const elapsed = stepStartRef.current > 0 ? Date.now() - stepStartRef.current : 0;
      const responseTimeMs = Math.max(minResponseTimeMs, elapsed);
      const stepToken = stepTokenRef.current;
      const sessionToken = sessionTokenRef.current;

      setIsAnswered(true);
      setIsLastCorrect(isCorrect);
      setFeedbackNote(note ?? null);
      giveAnswerFeedback(isCorrect, feedback);

      const ctx: FinalizeAnswerContext = {
        isCorrect,
        responseTimeMs,
        wasAssisted: getWasAssisted(),
      };

      onAnswerFinalizedRef.current?.(ctx);

      const trackedPromise = (async () => {
        try {
          const earnedXp = await persistAnswerRef.current(ctx);
          if (sessionToken !== sessionTokenRef.current) return;
          if (stepToken === stepTokenRef.current) {
            setLastEarnedXp(earnedXp);
          }
          if (earnedXp > 0) {
            setSessionXp((prev) => prev + earnedXp);
          }
        } catch (err) {
          console.warn("Failed to persist quiz answer:", err);
          if (sessionToken === sessionTokenRef.current && stepToken === stepTokenRef.current) {
            setLastEarnedXp(0);
          }
        }
      })();

      inFlightPromisesRef.current.add(trackedPromise);
      try {
        await trackedPromise;
      } finally {
        inFlightPromisesRef.current.delete(trackedPromise);
      }
    },
    [hasActiveStep, minResponseTimeMs, getWasAssisted, giveAnswerFeedback]
  );

  const handleSelectOption = useCallback(
    async (opt: QuizOptionItem) => {
      if (!hasActiveStep || isAnsweredRef.current) return;
      setSelectedOptionId(opt.id);
      await finalizeAnswer(opt.isCorrect);
    },
    [hasActiveStep, finalizeAnswer]
  );

  const handleTypingSubmit = useCallback(
    async (res: PhoneticTypingResult) => {
      if (!hasActiveStep || isAnsweredRef.current) return;
      const note =
        res.verdict === "almost"
          ? {
              verdictNl: "Bijna exact!",
              detailNl: `Officiële spelling: ${res.expectedDisplay}`,
            }
          : null;
      await finalizeAnswer(res.isCorrect, note);
    },
    [hasActiveStep, finalizeAnswer]
  );

  const handleTileSubmit = useCallback(
    async (isCorrect: boolean) => {
      if (!hasActiveStep || isAnsweredRef.current) return;
      await finalizeAnswer(isCorrect);
    },
    [hasActiveStep, finalizeAnswer]
  );

  const handleWritingComplete = useCallback(
    async (outcome: QuizWritingOutcome) => {
      if (!hasActiveStep || isAnsweredRef.current) return;
      if (outcome.wasAssisted) markHintUsed();
      const note =
        outcome.passed && outcome.feedbackNl
          ? {
              verdictNl: outcome.feedbackNl,
              detailNl: outcome.score === undefined ? undefined : `Score: ${outcome.score}%`,
            }
          : null;
      // The writing check already gave the haptic, and the sound of each failed drawing.
      await finalizeAnswer(outcome.passed, note, {
        haptic: false,
        sound: outcome.passed,
      });
    },
    [hasActiveStep, finalizeAnswer, markHintUsed]
  );

  return {
    selectedOptionId,
    isAnswered,
    isLastCorrect,
    feedbackNote,
    lastEarnedXp,
    sessionXp,
    latinHintRevealed,
    revealLatinHint,
    markAudioAutoplayed,
    markManualPlay,
    finalizeAnswer,
    handleSelectOption,
    handleTypingSubmit,
    handleTileSubmit,
    /** For a silent check or a failed drawing: part of the run of answers, but not scored. */
    handleCheckAnswered: giveAnswerFeedback,
    handleWritingComplete,
    completeStep,
    hasRightAnswer,
    waitForInFlightAnswer,
    markStepStarted,
    resetStepAnswerState,
    resetSessionAnswerState,
    addSessionXp,
  };
}

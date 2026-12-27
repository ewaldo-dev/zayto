import { useCallback, useEffect, useRef, useState } from "react";
import { triggerNotificationHaptic } from "../../../core/utils/hapticsUtils";
import { ReviewRating } from "../../../engine/srs";
import { PhoneticTypingResult } from "../../../engine/suraytLinguistics";
import { QuizOptionItem } from "../components/QuizOptionList";

/**
 * Narrow structural type matching `WritingExerciseOutcome` without importing
 * across feature boundaries from `features/writing/`.
 */
export interface QuizWritingOutcome {
  passed: boolean;
  usedHint?: boolean;
  feedbackNl?: string;
}

export interface FinalizeAnswerContext {
  isCorrect: boolean;
  responseTimeMs: number;
  explicitRating?: ReviewRating;
  note: string | null;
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
  /** Session-owned writing mute state supplied by the parent controller. */
  writingMutedForSession?: boolean;
  setWritingMutedForSession?: (muted: boolean) => void;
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
  writingMutedForSession = false,
  setWritingMutedForSession = () => {},
}: UseQuizStepStateOptions) {
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [isLastCorrect, setIsLastCorrect] = useState<boolean | null>(null);
  const [feedbackNote, setFeedbackNote] = useState<string | null>(null);
  const [lastEarnedXp, setLastEarnedXp] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [latinHintRevealed, setLatinHintRevealed] = useState(false);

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
  }, []);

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
  }, []);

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
    async (isCorrect: boolean, note?: string | null, explicitRating?: ReviewRating) => {
      if (!hasActiveStep || isAnsweredRef.current) return;
      isAnsweredRef.current = true;

      const elapsed = stepStartRef.current > 0 ? Date.now() - stepStartRef.current : 0;
      const responseTimeMs = Math.max(minResponseTimeMs, elapsed);
      const normalizedNote = note ?? null;
      const stepToken = stepTokenRef.current;
      const sessionToken = sessionTokenRef.current;

      setIsAnswered(true);
      setIsLastCorrect(isCorrect);
      setFeedbackNote(normalizedNote);
      triggerNotificationHaptic(isCorrect ? "success" : "error");

      const ctx: FinalizeAnswerContext = {
        isCorrect,
        responseTimeMs,
        explicitRating,
        note: normalizedNote,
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
    [hasActiveStep, minResponseTimeMs]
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
        res.verdict === "almost" ? `Bijna exact! Officiële spelling: ${res.expectedDisplay}` : null;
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
      const explicitRating: ReviewRating | undefined =
        outcome.passed && outcome.usedHint ? 2 : undefined;
      await finalizeAnswer(outcome.passed, outcome.feedbackNl, explicitRating);
    },
    [hasActiveStep, finalizeAnswer]
  );

  const handleUnmuteWritingSession = useCallback(() => {
    setWritingMutedForSession(false);
  }, [setWritingMutedForSession]);


  return {
    selectedOptionId,
    isAnswered,
    isLastCorrect,
    feedbackNote,
    lastEarnedXp,
    sessionXp,
    latinHintRevealed,
    setLatinHintRevealed,
    writingMutedForSession,
    setWritingMutedForSession,
    finalizeAnswer,
    handleSelectOption,
    handleTypingSubmit,
    handleTileSubmit,
    handleWritingComplete,
    handleUnmuteWritingSession,
    waitForInFlightAnswer,
    markStepStarted,
    resetStepAnswerState,
    resetSessionAnswerState,
    addSessionXp,
  };
}

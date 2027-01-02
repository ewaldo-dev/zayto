import { useCallback, useEffect, useRef, useState } from "react";
import { recordParadigmTurn } from "../../../engine/tracker";
import { useAnswerFeedback } from "../../../hooks/useAnswerFeedback";
import {
  evaluateParadigmSrsTurn,
  type ParadigmQuestionOutcome,
} from "../../paradigms/model/paradigmGradingModel";
import type { ParadigmStepFeedback } from "../../paradigms/model/paradigmPracticeMachine";
import {
  isParadigmReviewStep,
  type ParadigmReviewQuestionStep,
  type ReviewStep,
} from "../model/reviewBatchBuilder";

const XP_PER_CORRECT_FORM = 5;

interface OpenTurn {
  startedAtMs: number;
  outcomes: ParadigmQuestionOutcome[];
  formOutcomes: { person: string; isCorrect: boolean }[];
}

const openTurn = (): OpenTurn => ({ startedAtMs: Date.now(), outcomes: [], formOutcomes: [] });

/**
 * The paradigm questions of a review round. The questions of one paradigm follow each other and
 * are stored together as one turn after the last one; leaving halfway stores nothing (ADR-024).
 */
export function useParadigmReviewTurn(
  currentStep: ReviewStep | null,
  onXpStored: (xp: number) => void
) {
  const { answered, reset: resetSounds, hasRightAnswer } = useAnswerFeedback();
  const [feedback, setFeedback] = useState<ParadigmStepFeedback | null>(null);
  const [savedTurnCount, setSavedTurnCount] = useState(0);
  const turnRef = useRef<OpenTurn>(openTurn());
  const pendingSavesRef = useRef<Set<Promise<void>>>(new Set());
  const roundTokenRef = useRef(0);

  const step = currentStep && isParadigmReviewStep(currentStep) ? currentStep : null;
  const isFeedbackShown = feedback !== null;

  useEffect(() => {
    if (step?.groupIndex === 0) turnRef.current = openTurn();
  }, [step]);

  const saveTurn = useCallback(
    (
      { paradigmId, entry }: ParadigmReviewQuestionStep,
      { startedAtMs, outcomes, formOutcomes }: OpenTurn
    ) => {
      const { rating, isCardCorrect, passedPillars } = evaluateParadigmSrsTurn(
        entry.forms.length,
        outcomes
      );
      const roundToken = roundTokenRef.current;
      const save = (async () => {
        try {
          const { xpEarned } = await recordParadigmTurn({
            paradigmId,
            rating,
            isCardCorrect,
            passedPillars,
            formOutcomes,
            responseTimeMs: Math.max(1000, Date.now() - startedAtMs),
            xpEarned: outcomes.filter((o) => o.firstTryCorrect).length * XP_PER_CORRECT_FORM,
            isLessonCompletion: false,
            immediateLevelUpModal: false,
          });
          if (roundToken !== roundTokenRef.current) return;
          setSavedTurnCount((n) => n + 1);
          onXpStored(xpEarned);
        } catch (err) {
          console.warn("Failed to store a paradigm turn:", err);
        }
      })();
      pendingSavesRef.current.add(save);
      void save.finally(() => pendingSavesRef.current.delete(save));
    },
    [onXpStored]
  );

  /** False when the current step takes no answer now. */
  const answer = useCallback(
    (payload: ParadigmStepFeedback): boolean => {
      if (!step || isFeedbackShown) return false;
      const { isCorrect } = payload;
      answered(isCorrect);
      setFeedback(payload);
      const { skill, targetForm } = step.question;
      turnRef.current.outcomes.push({ skill, firstTryCorrect: isCorrect });
      turnRef.current.formOutcomes.push({ person: targetForm.person, isCorrect });
      if (step.isLastInGroup) saveTurn(step, turnRef.current);
      return true;
    },
    [answered, isFeedbackShown, saveTurn, step]
  );

  const clearFeedback = useCallback(() => setFeedback(null), []);

  /** Never rejects: a failed save must not keep the learner in the round. */
  const waitForSaves = useCallback(async () => {
    while (pendingSavesRef.current.size > 0) {
      await Promise.allSettled([...pendingSavesRef.current]);
    }
  }, []);

  const resetRound = useCallback(() => {
    roundTokenRef.current += 1;
    turnRef.current = openTurn();
    setFeedback(null);
    setSavedTurnCount(0);
    resetSounds();
  }, [resetSounds]);

  const isUnfinished =
    step !== null &&
    (step.groupIndex > 0 || isFeedbackShown) &&
    !(step.isLastInGroup && isFeedbackShown);

  return {
    feedback,
    hasRightAnswer,
    isUnfinished,
    hasSavedTurn: savedTurnCount > 0,
    answer,
    clearFeedback,
    waitForSaves,
    resetRound,
  };
}

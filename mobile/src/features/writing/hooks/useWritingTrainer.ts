import { useCallback, useEffect, useRef, useState } from "react";
import { recordExerciseAttempt } from "../../../engine/tracker";
import { useAnswerFeedback } from "../../../hooks/useAnswerFeedback";
import {
  clearActiveStudyContext,
  setActiveStudyContext,
} from "../../feedback/model/breadcrumbTracker";
import type { StrokePoint, WritingStage, WritingTarget } from "../model/writingTypes";
import { useWritingController } from "./useWritingController";

export interface WritingRecordConfig {
  itemId: string;
  itemType: "word" | "letter";
  skillPillar: "grammar_roots" | "serto_reading";
  recordKey: string;
  shouldRecord: boolean;
}

export interface UseWritingTrainerConfig {
  target: WritingTarget | null;
  trackedItemId: string | null;
  stepType: "word_write" | "letter_write";
  stageHints: Record<WritingStage, string>;
  recordConfig: WritingRecordConfig | null;
  completedPrimaryLabel: string;
  onCompletedPrimaryPress: () => void;
  onResetTransientState?: () => void;
}

/**
 * Shared writing trainer state, study-context tracking, XP recording, and
 * primary-action orchestration for WordWritingScreen and LetterWritingScreen.
 * Resets transient UI state synchronously during render when trackedItemId changes.
 */
export function useWritingTrainer({
  target,
  trackedItemId,
  stepType,
  stageHints,
  recordConfig,
  completedPrimaryLabel,
  onCompletedPrimaryPress,
  onResetTransientState,
}: UseWritingTrainerConfig) {
  const [prevTrackedItemId, setPrevTrackedItemId] = useState<string | null>(trackedItemId);
  const [isDrawing, setIsDrawing] = useState(false);
  const [earnedXp, setEarnedXp] = useState(0);
  const { answered, reset: resetFeedback } = useAnswerFeedback();
  const recordedKeysRef = useRef<Set<string>>(new Set());
  /** Record keys that needed a hint or a second freehand check; restarting a stage keeps them. */
  const assistedKeysRef = useRef<Set<string>>(new Set());
  const attemptStartRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);
  const trackedItemIdRef = useRef<string | null>(trackedItemId);

  useEffect(() => {
    trackedItemIdRef.current = trackedItemId;
  }, [trackedItemId]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Synchronous state reset on route-param change (never deferred to useEffect)
  if (trackedItemId !== prevTrackedItemId) {
    setPrevTrackedItemId(trackedItemId);
    setIsDrawing(false);
    setEarnedXp(0);
  }

  useEffect(() => {
    attemptStartRef.current = 0;
    resetFeedback();
  }, [trackedItemId, resetFeedback]);

  useEffect(() => {
    if (!trackedItemId) {
      clearActiveStudyContext();
      return;
    }
    setActiveStudyContext(
      stepType === "word_write"
        ? { wordId: trackedItemId, stepType }
        : { letterId: trackedItemId, stepType }
    );
    return () => {
      clearActiveStudyContext();
    };
  }, [stepType, trackedItemId]);

  const ctrl = useWritingController(target);

  const isPartCompleted = ctrl.evaluation?.tier === "pass" && ctrl.stage === "freehand";
  const stageHintNl = stageHints[ctrl.stage];

  const primaryLabel = ctrl.canAdvance
    ? "Volgende stap"
    : isPartCompleted
      ? completedPrimaryLabel
      : "Controleer";

  const resetForSelectionChange = useCallback(() => {
    setEarnedXp(0);
    attemptStartRef.current = Date.now();
    onResetTransientState?.();
  }, [onResetTransientState]);

  const handleSelectStage = useCallback(
    (nextStage: WritingStage) => {
      setEarnedXp(0);
      attemptStartRef.current = Date.now();
      onResetTransientState?.();
      ctrl.selectStage(nextStage);
    },
    [ctrl, onResetTransientState]
  );

  const handleStrokeStart = useCallback(
    (pt: StrokePoint) => {
      if (attemptStartRef.current === 0) {
        attemptStartRef.current = Date.now();
      }
      ctrl.handleStrokeStart(pt);
    },
    [ctrl]
  );

  const recordKey = recordConfig?.recordKey;
  const markAssisted = useCallback(() => {
    if (recordKey) assistedKeysRef.current.add(recordKey);
  }, [recordKey]);

  const handlePrimaryPress = useCallback(() => {
    if (ctrl.canAdvance) {
      setEarnedXp(0);
      attemptStartRef.current = 0;
      onResetTransientState?.();
      ctrl.advanceStage();
      return;
    }

    if (isPartCompleted) {
      setEarnedXp(0);
      attemptStartRef.current = 0;
      onCompletedPrimaryPress();
      return;
    }

    const result = ctrl.checkDrawing();
    if (!result) return;
    // Once per drawing. The check already gave the haptic.
    if (!ctrl.evaluation) answered(result.tier === "pass", { haptic: false });
    if (ctrl.stage !== "freehand") return;
    if (result.tier !== "pass") {
      markAssisted();
      return;
    }
    if (recordConfig?.shouldRecord) {
      if (!recordedKeysRef.current.has(recordConfig.recordKey)) {
        recordedKeysRef.current.add(recordConfig.recordKey);
        const responseTimeMs =
          attemptStartRef.current > 0 ? Math.max(400, Date.now() - attemptStartRef.current) : 1500;
        const expectedItemId = recordConfig.itemId;
        recordExerciseAttempt({
          itemId: recordConfig.itemId,
          itemType: recordConfig.itemType,
          skillPillar: recordConfig.skillPillar,
          isCorrect: true,
          responseTimeMs,
          wasAssisted: assistedKeysRef.current.has(recordConfig.recordKey),
        })
          .then((res) => {
            if (isMountedRef.current && trackedItemIdRef.current === expectedItemId) {
              setEarnedXp(res.xpEarned);
            }
          })
          .catch(() => {});
      }
    }
  }, [
    answered,
    ctrl,
    isPartCompleted,
    markAssisted,
    onCompletedPrimaryPress,
    onResetTransientState,
    recordConfig,
  ]);

  return {
    ctrl,
    isDrawing,
    setIsDrawing,
    earnedXp,
    isPartCompleted,
    stageHintNl,
    primaryLabel,
    resetForSelectionChange,
    handleSelectStage,
    handleStrokeStart,
    handlePrimaryPress,
    markAssisted,
  };
}

export type WritingTrainerHandle = ReturnType<typeof useWritingTrainer>;

import { useCallback, useState } from "react";
import * as Haptics from "expo-haptics";
import { evaluateDrawing, isPointNearTarget } from "../engine/writingEvaluatorEngine";
import {
  StrokePoint,
  WritingEvaluationResult,
  WritingStage,
  WritingTarget,
} from "../model/writingTypes";

export const WRITING_STAGES: readonly { key: WritingStage; labelNl: string }[] = [
  { key: "guided", labelNl: "1. Overtekenen" },
  { key: "faded", labelNl: "2. Vervagend" },
  { key: "freehand", labelNl: "3. Vrij" },
];

/**
 * Shared state and evaluation controller for Serto writing sessions
 * (works identically for single letters and connected words).
 */
export function useWritingController(target: WritingTarget | null) {
  const [trackedTargetId, setTrackedTargetId] = useState<string | null>(target?.id ?? null);
  const [stage, setStage] = useState<WritingStage>("guided");
  const [userStrokes, setUserStrokes] = useState<StrokePoint[][]>([]);
  const [activeStroke, setActiveStroke] = useState<StrokePoint[]>([]);
  const [isActiveOnGlyph, setIsActiveOnGlyph] = useState(true);
  const [evaluation, setEvaluation] = useState<WritingEvaluationResult | null>(null);
  const [hintFlashId, setHintFlashId] = useState(0);
  const [completedStages, setCompletedStages] = useState<Set<WritingStage>>(() => new Set());

  const resetCanvas = useCallback(() => {
    setUserStrokes([]);
    setActiveStroke([]);
    setIsActiveOnGlyph(true);
    setEvaluation(null);
  }, []);

  // Reset session state synchronously when switching to a different target
  const currentTargetId = target?.id ?? null;
  if (currentTargetId !== trackedTargetId) {
    setTrackedTargetId(currentTargetId);
    setStage("guided");
    setUserStrokes([]);
    setActiveStroke([]);
    setIsActiveOnGlyph(true);
    setEvaluation(null);
    setCompletedStages(new Set());
  }

  const selectStage = useCallback(
    (nextStage: WritingStage) => {
      Haptics.selectionAsync();
      setStage(nextStage);
      resetCanvas();
    },
    [resetCanvas]
  );

  const flashHint = useCallback(() => {
    Haptics.selectionAsync();
    setHintFlashId((prev) => prev + 1);
  }, []);

  const handleStrokeStart = useCallback(
    (pt: StrokePoint) => {
      if (evaluation) {
        setEvaluation(null);
      }
      setActiveStroke([pt]);
      if (stage === "guided" && target) {
        setIsActiveOnGlyph(isPointNearTarget(pt, target));
      }
    },
    [evaluation, stage, target]
  );

  const handleStrokeMove = useCallback(
    (pt: StrokePoint) => {
      setActiveStroke((prev) => [...prev, pt]);
      if (stage === "guided" && target) {
        setIsActiveOnGlyph(isPointNearTarget(pt, target));
      }
    },
    [stage, target]
  );

  const handleStrokeEnd = useCallback(() => {
    setActiveStroke((current) => {
      if (current.length > 0) {
        setUserStrokes((prev) => [...prev, current]);
      }
      return [];
    });
    setIsActiveOnGlyph(true);
  }, []);

  const checkDrawing = useCallback(() => {
    if (!target) return;
    const allStrokes = activeStroke.length > 0 ? [...userStrokes, activeStroke] : userStrokes;
    const result = evaluateDrawing(allStrokes, target, { stage });
    setEvaluation(result);

    if (result.tier === "pass") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCompletedStages((prev) => new Set(prev).add(stage));
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
  }, [activeStroke, stage, target, userStrokes]);

  const advanceStage = useCallback(() => {
    Haptics.selectionAsync();
    if (stage === "guided") {
      setStage("faded");
      resetCanvas();
    } else if (stage === "faded") {
      setStage("freehand");
      resetCanvas();
    } else {
      resetCanvas();
    }
  }, [resetCanvas, stage]);

  const hasInk = userStrokes.length > 0 || activeStroke.length > 0;
  const canAdvance = evaluation?.tier === "pass" && stage !== "freehand";

  return {
    stage,
    completedStages,
    userStrokes,
    activeStroke,
    isActiveOnGlyph,
    evaluation,
    hintFlashId,
    hasInk,
    canAdvance,
    selectStage,
    flashHint,
    resetCanvas,
    handleStrokeStart,
    handleStrokeMove,
    handleStrokeEnd,
    checkDrawing,
    advanceStage,
  };
}

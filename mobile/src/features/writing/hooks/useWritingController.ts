import { useCallback, useState } from "react";
import * as Haptics from "expo-haptics";
import { evaluateDrawing, evaluateGuidedProgress } from "../engine/writingEvaluatorEngine";
import {
  GuidedStrokeProgress,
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
  const [guidedProgress, setGuidedProgress] = useState<GuidedStrokeProgress | null>(null);
  const [evaluation, setEvaluation] = useState<WritingEvaluationResult | null>(null);
  const [demoRunId, setDemoRunId] = useState(0);
  const [completedStages, setCompletedStages] = useState<Set<WritingStage>>(() => new Set());

  const resetCanvas = useCallback(() => {
    setUserStrokes([]);
    setActiveStroke([]);
    setGuidedProgress(null);
    setEvaluation(null);
  }, []);

  // Reset session state synchronously when switching to a different target
  const currentTargetId = target?.id ?? null;
  if (currentTargetId !== trackedTargetId) {
    setTrackedTargetId(currentTargetId);
    setStage("guided");
    setUserStrokes([]);
    setActiveStroke([]);
    setGuidedProgress(null);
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

  const playDemo = useCallback(() => {
    Haptics.selectionAsync();
    setDemoRunId((prev) => prev + 1);
  }, []);

  const handleStrokeStart = useCallback(
    (pt: StrokePoint) => {
      if (evaluation) {
        setEvaluation(null);
      }
      const next = [pt];
      setActiveStroke(next);
      if (stage === "guided" && target?.skeletonStrokes[0]) {
        setGuidedProgress(evaluateGuidedProgress(next, target.skeletonStrokes[0]));
      }
    },
    [evaluation, stage, target]
  );

  const handleStrokeMove = useCallback(
    (pt: StrokePoint) => {
      setActiveStroke((prev) => {
        const next = [...prev, pt];
        if (stage === "guided" && target?.skeletonStrokes[0]) {
          setGuidedProgress(evaluateGuidedProgress(next, target.skeletonStrokes[0]));
        }
        return next;
      });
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
    guidedProgress,
    evaluation,
    demoRunId,
    hasInk,
    canAdvance,
    selectStage,
    playDemo,
    resetCanvas,
    handleStrokeStart,
    handleStrokeMove,
    handleStrokeEnd,
    checkDrawing,
    advanceStage,
  };
}

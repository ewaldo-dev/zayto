import { useCallback, useEffect, useRef, useState } from "react";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../core/utils/hapticsUtils";
import { evaluateDrawing, isPointNearTarget } from "../engine/writingEvaluatorEngine";
import {
  StrokePoint,
  WritingEvaluationResult,
  WritingStage,
  WritingTarget,
} from "../model/writingTypes";

export const WRITING_STAGES: readonly {
  key: WritingStage;
  stepNumber: number;
  labelNl: string;
}[] = [
  { key: "guided", stepNumber: 1, labelNl: "Overtekenen" },
  { key: "copy", stepNumber: 2, labelNl: "Naschrijven" },
  { key: "freehand", stepNumber: 3, labelNl: "Vrij" },
];

const MIN_STROKE_DELTA_SQ = 0.012 * 0.012;

/**
 * Shared state and evaluation controller for Serto writing sessions
 * (works identically for single letters and connected words).
 */
export function useWritingController(
  target: WritingTarget | null,
  initialStage: WritingStage = "guided"
) {
  const [trackedTargetId, setTrackedTargetId] = useState<string | null>(target?.id ?? null);
  const [stage, setStage] = useState<WritingStage>(initialStage);
  const [userStrokes, setUserStrokes] = useState<StrokePoint[][]>([]);
  const [activeStroke, setActiveStroke] = useState<StrokePoint[]>([]);
  const [isActiveOnGlyph, setIsActiveOnGlyph] = useState(true);
  const [evaluation, setEvaluation] = useState<WritingEvaluationResult | null>(null);
  const [completedStages, setCompletedStages] = useState<Set<WritingStage>>(() => new Set());
  const activeStrokeRef = useRef<StrokePoint[]>([]);

  const resetCanvas = useCallback(() => {
    activeStrokeRef.current = [];
    setUserStrokes([]);
    setActiveStroke([]);
    setIsActiveOnGlyph(true);
    setEvaluation(null);
  }, []);

  // Reset session state synchronously when switching to a different target
  const currentTargetId = target?.id ?? null;
  if (currentTargetId !== trackedTargetId) {
    setTrackedTargetId(currentTargetId);
    setStage(initialStage);
    setUserStrokes([]);
    setActiveStroke([]);
    setIsActiveOnGlyph(true);
    setEvaluation(null);
    setCompletedStages(new Set());
  }

  useEffect(() => {
    activeStrokeRef.current = [];
  }, [trackedTargetId]);

  const selectStage = useCallback(
    (nextStage: WritingStage) => {
      triggerSelectionHaptic();
      setStage(nextStage);
      resetCanvas();
    },
    [resetCanvas]
  );

  const handleStrokeStart = useCallback(
    (pt: StrokePoint) => {
      if (evaluation) {
        setEvaluation(null);
      }
      const nextStroke = [pt];
      activeStrokeRef.current = nextStroke;
      setActiveStroke(nextStroke);
      if (stage === "guided" && target) {
        setIsActiveOnGlyph(isPointNearTarget(pt, target));
      }
    },
    [evaluation, stage, target]
  );

  const handleStrokeMove = useCallback(
    (pt: StrokePoint) => {
      const current = activeStrokeRef.current;
      const last = current[current.length - 1];
      if (last) {
        const dx = pt.x - last.x;
        const dy = pt.y - last.y;
        if (dx * dx + dy * dy < MIN_STROKE_DELTA_SQ) {
          return;
        }
      }
      const nextStroke = [...current, pt];
      activeStrokeRef.current = nextStroke;
      setActiveStroke(nextStroke);
      if (stage === "guided" && target) {
        setIsActiveOnGlyph(isPointNearTarget(pt, target));
      }
    },
    [stage, target]
  );

  const handleStrokeEnd = useCallback(() => {
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = [];
    setActiveStroke([]);
    if (finished.length > 0) {
      setUserStrokes((prev) => [...prev, finished]);
    }
    setIsActiveOnGlyph(true);
  }, []);

  const checkDrawing = useCallback((): WritingEvaluationResult | null => {
    if (!target) return null;
    const allStrokes = activeStroke.length > 0 ? [...userStrokes, activeStroke] : userStrokes;
    const result = evaluateDrawing(allStrokes, target, { stage });
    setEvaluation(result);

    if (result.tier === "pass") {
      triggerNotificationHaptic("success");
      setCompletedStages((prev) => new Set(prev).add(stage));
    } else {
      triggerImpactHaptic("light");
    }
    return result;
  }, [activeStroke, stage, target, userStrokes]);

  const advanceStage = useCallback(() => {
    triggerSelectionHaptic();
    if (stage === "guided") {
      setStage("copy");
      resetCanvas();
    } else if (stage === "copy") {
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
    hasInk,
    canAdvance,
    selectStage,
    resetCanvas,
    handleStrokeStart,
    handleStrokeMove,
    handleStrokeEnd,
    checkDrawing,
    advanceStage,
  };
}

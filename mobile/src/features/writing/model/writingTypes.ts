export type WritingStage = "guided" | "copy" | "freehand";
export type DiacriticPlacement = "above" | "below";
export type DiacriticKind = "dot" | "double_dot" | "tilde" | "vowel_mark";
export type EvaluationTier = "pass" | "close" | "retry";

/** Single source of truth for passing/close accuracy thresholds across all writing exercises. */
export const WRITING_PASS_THRESHOLD = 70;
export const WRITING_CLOSE_THRESHOLD = 52;

export interface StrokePoint {
  x: number;
  y: number;
}

export interface BodyCoveragePoint {
  x: number;
  y: number;
  /** Local half-thickness of the filled font ink at this point (in UPM units). */
  r: number;
}

export interface BoundingBox {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

export interface TargetDiacritic {
  id: string;
  placement: DiacriticPlacement;
  kind: DiacriticKind;
  anchor: StrokePoint;
}

export interface PositionedSvgOutline {
  id: string;
  d: string;
  offsetX: number;
  offsetY: number;
}

/**
 * Stroke-order-free target consumed by WritingCanvas and writingEvaluatorEngine
 * for both single Serto letters and multi-letter connected words.
 */
export interface WritingTarget {
  id: string;
  displaySerto: string;
  kind: "letter" | "word";
  /** Exact vector outlines from NotoSansSyriacWestern-Regular.ttf for the ghost guide. */
  outlinePaths: PositionedSvgOutline[];
  /** Interior filled-body sample points with local thickness for bidirectional shape overlap. */
  bodyPoints: BodyCoveragePoint[];
  /** Bounding box of the consonant body (excluding detached dots/vowels). */
  bodyBox: BoundingBox;
  /** Expected number of connected consonant chunks (1 for a letter, 1+ for a word). */
  expectedChunkCount: number;
  /** Estimated natural 1-line finger length (in UPM units) for ink-ratio anti-scribble checks. */
  expectedInkLength: number;
  /** Order-independent dots (Dolath/Rish) and Zow'e marks with expected anchor placement. */
  diacritics: TargetDiacritic[];
  viewBox: BoundingBox;
  baselineY: number;
}

export type WritingFeedbackCode =
  | "excellent"
  | "good"
  | "wrong_direction"
  | "missing_diacritic"
  | "diacritic_wrong_side"
  | "unexpected_diacritic"
  | "shape_off"
  | "too_short";

export type MissedBodyRegion = "right" | "middle" | "left";

export interface WritingEvaluationResult {
  totalScore: number;
  shapeScore: number;
  diacriticScore: number;
  tier: EvaluationTier;
  feedbackCode: WritingFeedbackCode;
  feedbackNl: string;
  missedDiacritics?: readonly TargetDiacritic[];
  missedBodyRegion?: MissedBodyRegion | null;
}

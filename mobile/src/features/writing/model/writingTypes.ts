import { SertoContextualForm } from "../../../engine/suraytLinguistics";

export type WritingStage = "guided" | "faded" | "freehand";
export type DiacriticPlacement = "above" | "below";
export type DiacriticKind = "dot" | "double_dot" | "vowel_mark";
export type EvaluationTier = "pass" | "close" | "retry";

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

export interface GlyphTemplate {
  /** Unicode codepoint of the base Syriac consonant, e.g. 0x0710 (Olaph). */
  codePoint: number;
  form: SertoContextualForm;
  /** Ordered RTL polylines forming the consonant skeleton on baseline y = 0. */
  skeletonStrokes: StrokePoint[][];
  /** Right entry anchor (connects to previous letter's joinOut). */
  joinIn?: StrokePoint;
  /** Left exit anchor (connects to next letter's joinIn). */
  joinOut?: StrokePoint;
  /** Anchor points for Zow'e vowels and inherent consonant dots. */
  topAnchor: StrokePoint;
  bottomAnchor: StrokePoint;
  /** Built-in consonant dots (e.g. Dolath below, Rish above). */
  inherentDiacritics?: DiacriticPlacement[];
  /** Visual horizontal advance width when not joined to the next letter. */
  advanceWidth: number;
}

export interface DiacriticTemplate {
  codePoint: number;
  placement: DiacriticPlacement;
  kind: DiacriticKind;
  /** Local polylines centered around (0, 0) in normalized glyph units. */
  strokes: StrokePoint[][];
}

export interface TargetDiacritic {
  id: string;
  placement: DiacriticPlacement;
  kind: DiacriticKind;
  anchor: StrokePoint;
  strokes: StrokePoint[][];
}

export interface PositionedSvgOutline {
  id: string;
  d: string;
  offsetX: number;
  offsetY: number;
}

/**
 * Unified target consumed by WritingCanvas and writingEvaluatorEngine
 * for both single letters and multi-letter connected Serto words.
 */
export interface WritingTarget {
  id: string;
  displaySerto: string;
  kind: "letter" | "word";
  /** Exact vector outlines from NotoSansSyriacWestern-Regular.ttf for the ghost guide. */
  outlinePaths: PositionedSvgOutline[];
  /** Connected RTL skeleton strokes (1 for a letter, 1+ chunks for a word). */
  skeletonStrokes: StrokePoint[][];
  /** Interior filled-body sample points with local thickness for thick/compact glyphs. */
  bodyPoints: BodyCoveragePoint[];
  /** True when the glyph contains an authentic closed loop (e.g. Mim, Waw, He, Teth). */
  hasClosedLoop: boolean;
  /** Order-independent dots and Zow'e marks with expected anchor placement. */
  diacritics: TargetDiacritic[];
  viewBox: BoundingBox;
  baselineY: number;
  /** True when a contextual form fell back to its isolated base template. */
  usedFallbackForm: boolean;
}

export type WritingFeedbackCode =
  | "excellent"
  | "good"
  | "wrong_direction"
  | "missing_diacritic"
  | "diacritic_wrong_side"
  | "shape_off"
  | "too_short";

export interface GuidedStrokeProgress {
  /** Fraction [0..1] of ordered RTL checkpoints reached along the active stroke. */
  progress: number;
  /** True while the latest user point stays within the allowed corridor. */
  isOnTrack: boolean;
  /** True when the user reached the final checkpoint in the right direction. */
  completed: boolean;
  /** True when the user clearly started moving left-to-right instead of RTL. */
  wrongDirection: boolean;
}

export interface WritingEvaluationResult {
  totalScore: number;
  skeletonScore: number;
  diacriticScore: number;
  tier: EvaluationTier;
  feedbackCode: WritingFeedbackCode;
  feedbackNl: string;
}

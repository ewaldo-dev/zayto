import {
  canSertoJoinLeft,
  resolveSertoContextualForm,
  SertoContextualForm,
  splitSertoGraphemes,
  SYRIAC_RIGHT_JOIN_ONLY,
} from "../../../engine/suraytLinguistics";
import {
  FontGlyphOutline,
  lookupDiacriticOutline,
  lookupFontOutline,
} from "../model/sertoFontOutlines";
import { INHERENT_CONSONANT_DOTS, SERTO_DIACRITIC_META } from "../model/sertoWritingMeta";
import {
  BodyCoveragePoint,
  BoundingBox,
  PositionedSvgOutline,
  StrokePoint,
  TargetDiacritic,
  WritingTarget,
} from "../model/writingTypes";
import { computeBoundingBox } from "./strokeGeometry";

const ZWJ = "\u200D";
const UNJOINED_CHUNK_GAP = 0.08;
const VIEWBOX_PADDING_X = 0.22;
const VIEWBOX_PADDING_Y = 0.24;
const MIN_VIEWBOX_WIDTH = 1.05;
const MIN_VIEWBOX_HEIGHT = 1.1;

/**
 * Clamps invalid contextual forms for right-join-only Serto letters to their authentic
 * orthographic equivalents (initial -> isolated, medial -> final).
 */
export function normalizeContextualFormForCodePoint(
  codePoint: number,
  form: SertoContextualForm
): SertoContextualForm {
  if (!SYRIAC_RIGHT_JOIN_ONLY.has(codePoint)) {
    return form;
  }
  if (form === "initial") return "isolated";
  if (form === "medial") return "final";
  return form;
}

function formatContextualLetterDisplay(grapheme: string, form: SertoContextualForm): string {
  switch (form) {
    case "initial":
      return `${grapheme}${ZWJ}`;
    case "medial":
      return `${ZWJ}${grapheme}${ZWJ}`;
    case "final":
      return `${ZWJ}${grapheme}`;
    case "isolated":
    default:
      return grapheme;
  }
}

function buildPaddedViewBox(
  outlineBounds: readonly BoundingBox[],
  diacritics: readonly TargetDiacritic[]
): BoundingBox {
  const allPoints: StrokePoint[] = [
    ...outlineBounds.flatMap((b) => [
      { x: b.minX, y: b.minY },
      { x: b.minX + b.width, y: b.minY + b.height },
    ]),
    ...diacritics.map((d) => d.anchor),
    { x: 0, y: -0.58 },
    { x: 0, y: 0.28 },
  ];
  const raw = computeBoundingBox([allPoints]);
  const targetWidth = Math.max(raw.width + VIEWBOX_PADDING_X * 2, MIN_VIEWBOX_WIDTH);
  const targetHeight = Math.max(raw.height + VIEWBOX_PADDING_Y * 2, MIN_VIEWBOX_HEIGHT);
  const cx = raw.minX + raw.width / 2;
  const cy = raw.minY + raw.height / 2;

  return {
    minX: cx - targetWidth / 2,
    minY: cy - targetHeight / 2,
    width: targetWidth,
    height: targetHeight,
  };
}

interface AppendGraphemeMarksParams {
  baseCode: number;
  markCodes: readonly number[];
  fontOutline: FontGlyphOutline;
  offsetX: number;
  idPrefix: string;
  includeVowels: boolean;
  outlinePaths: PositionedSvgOutline[];
  outlineBounds: BoundingBox[];
  diacritics: TargetDiacritic[];
}

/**
 * Shared mark assembler used by both buildLetterTarget and buildWordTarget so consonant
 * modifiers (dots, tildes, inherent dots) and vowels share identical GPOS placement.
 */
function appendGraphemeMarks(params: AppendGraphemeMarksParams): void {
  const {
    baseCode,
    markCodes,
    fontOutline,
    offsetX,
    idPrefix,
    includeVowels,
    outlinePaths,
    outlineBounds,
    diacritics,
  } = params;

  const glyphMidX = (fontOutline.minX + fontOutline.maxX) / 2 + offsetX;
  const topFallback: StrokePoint = { x: glyphMidX, y: Math.min(fontOutline.minY - 0.16, -0.52) };
  const bottomFallback: StrokePoint = { x: glyphMidX, y: Math.max(fontOutline.maxY + 0.14, 0.24) };

  const inherentDot = INHERENT_CONSONANT_DOTS[baseCode];
  if (inherentDot) {
    const anchor = fontOutline.dotCenter
      ? { x: fontOutline.dotCenter.x + offsetX, y: fontOutline.dotCenter.y }
      : inherentDot === "above"
        ? topFallback
        : bottomFallback;
    diacritics.push({
      id: `${idPrefix}_dot_0`,
      placement: inherentDot,
      kind: "dot",
      anchor,
    });
  }

  for (let mIdx = 0; mIdx < markCodes.length; mIdx += 1) {
    const markCode = markCodes[mIdx];
    const markMeta = SERTO_DIACRITIC_META[markCode];
    if (!markMeta) continue;
    if (!includeVowels && !markMeta.isConsonantModifier) continue;

    const gposAnchor = fontOutline.markAnchors?.[String(markCode)];
    const anchor: StrokePoint = gposAnchor
      ? { x: gposAnchor.x + offsetX, y: gposAnchor.y }
      : markMeta.placement === "above"
        ? topFallback
        : bottomFallback;

    const markOutline = lookupDiacriticOutline(markCode);
    if (markOutline && markOutline.svgPath) {
      outlinePaths.push({
        id: `${idPrefix}_mark_outline_${mIdx}`,
        d: markOutline.svgPath,
        offsetX: anchor.x,
        offsetY: anchor.y,
      });
      outlineBounds.push({
        minX: markOutline.minX + anchor.x,
        minY: markOutline.minY + anchor.y,
        width: Math.max(markOutline.maxX - markOutline.minX, 0.04),
        height: Math.max(markOutline.maxY - markOutline.minY, 0.04),
      });
    }

    diacritics.push({
      id: `${idPrefix}_mark_${mIdx}`,
      placement: markMeta.placement,
      kind: markMeta.kind,
      anchor,
    });
  }
}

export interface BuildLetterTargetOptions {
  form?: SertoContextualForm;
}

/**
 * Builds a stroke-order-free WritingTarget for a single Serto consonant (base or sound variant)
 * directly from NotoSansSyriacWestern-Regular.ttf outlines, body points, and GPOS mark anchors.
 */
export function buildLetterTarget(
  letterChar: string,
  options: BuildLetterTargetOptions = {}
): WritingTarget | null {
  const graphemes = splitSertoGraphemes(letterChar.trim());
  const grapheme = graphemes[0];
  if (!grapheme) return null;

  const chars = Array.from(grapheme);
  const baseCode = chars[0]?.codePointAt(0);
  if (!baseCode) return null;

  const markCodes = chars
    .slice(1)
    .map((ch) => ch.codePointAt(0))
    .filter((cp): cp is number => typeof cp === "number");

  const form = normalizeContextualFormForCodePoint(baseCode, options.form ?? "isolated");
  const fontOutline = lookupFontOutline(baseCode, form);
  if (!fontOutline || !fontOutline.svgPath) return null;

  const outlinePaths: PositionedSvgOutline[] = [
    {
      id: `outline_${baseCode.toString(16)}_${form}`,
      d: fontOutline.svgPath,
      offsetX: 0,
      offsetY: 0,
    },
  ];
  const outlineBounds: BoundingBox[] = [
    {
      minX: fontOutline.minX,
      minY: fontOutline.minY,
      width: Math.max(fontOutline.maxX - fontOutline.minX, 0.05),
      height: Math.max(fontOutline.maxY - fontOutline.minY, 0.05),
    },
  ];

  const bodyPoints: BodyCoveragePoint[] = fontOutline.bodyPoints.map((p) => ({
    x: p.x,
    y: p.y,
    r: p.r,
  }));
  const bodyBox = computeBoundingBox([bodyPoints]);

  const diacritics: TargetDiacritic[] = [];
  appendGraphemeMarks({
    baseCode,
    markCodes,
    fontOutline,
    offsetX: 0,
    idPrefix: "letter",
    includeVowels: true,
    outlinePaths,
    outlineBounds,
    diacritics,
  });

  const codeSignature = [baseCode, ...markCodes].map((cp) => cp.toString(16)).join("_");
  return {
    id: `letter_${codeSignature}_${form}`,
    displaySerto: formatContextualLetterDisplay(grapheme, form),
    kind: "letter",
    outlinePaths,
    bodyPoints,
    bodyBox,
    expectedChunkCount: 1,
    expectedInkLength: Math.max(fontOutline.expectedInkLength, 0.25),
    diacritics,
    viewBox: buildPaddedViewBox(outlineBounds, diacritics),
    baselineY: 0,
  };
}

export interface BuildWordTargetOptions {
  /** Include Zow'e vowel marks attached to consonants (defaults to true). */
  includeVowels?: boolean;
}

/**
 * Composes a multi-letter Serto word into a unified WritingTarget directly from
 * NotoSansSyriacWestern-Regular.ttf outlines, respecting SYRIAC_RIGHT_JOIN_ONLY.
 */
export function buildWordTarget(
  sertoWord: string,
  options: BuildWordTargetOptions = {}
): WritingTarget | null {
  const includeVowels = options.includeVowels ?? true;
  const graphemes = splitSertoGraphemes(sertoWord);
  if (graphemes.length === 0) return null;

  const outlinePaths: PositionedSvgOutline[] = [];
  const outlineBounds: BoundingBox[] = [];
  const bodyPoints: BodyCoveragePoint[] = [];
  const diacritics: TargetDiacritic[] = [];

  let cursorX = 0;
  let expectedChunkCount = 0;
  let expectedInkLength = 0;

  for (let i = 0; i < graphemes.length; i += 1) {
    const grapheme = graphemes[i];
    const chars = Array.from(grapheme);
    const baseCode = chars[0]?.codePointAt(0);
    if (!baseCode) continue;

    const markCodes = chars
      .slice(1)
      .map((ch) => ch.codePointAt(0))
      .filter((cp): cp is number => typeof cp === "number");

    const form = normalizeContextualFormForCodePoint(
      baseCode,
      resolveSertoContextualForm(graphemes, i)
    );
    const fontOutline = lookupFontOutline(baseCode, form);
    if (!fontOutline || !fontOutline.svgPath) continue;

    const joinsFromPrev = i > 0 && canSertoJoinLeft(graphemes[i - 1]);
    if (i === 0 || !joinsFromPrev) {
      expectedChunkCount += 1;
    }
    const offsetX = i > 0 && !joinsFromPrev ? cursorX - UNJOINED_CHUNK_GAP : cursorX;

    outlinePaths.push({
      id: `w_outline_${i}_${baseCode.toString(16)}`,
      d: fontOutline.svgPath,
      offsetX,
      offsetY: 0,
    });
    outlineBounds.push({
      minX: fontOutline.minX + offsetX,
      minY: fontOutline.minY,
      width: Math.max(fontOutline.maxX - fontOutline.minX, 0.05),
      height: Math.max(fontOutline.maxY - fontOutline.minY, 0.05),
    });

    for (const bp of fontOutline.bodyPoints) {
      bodyPoints.push({ x: bp.x + offsetX, y: bp.y, r: bp.r });
    }
    expectedInkLength += fontOutline.expectedInkLength;

    appendGraphemeMarks({
      baseCode,
      markCodes,
      fontOutline,
      offsetX,
      idPrefix: `w_${i}`,
      includeVowels,
      outlinePaths,
      outlineBounds,
      diacritics,
    });

    cursorX = offsetX - fontOutline.advanceWidth;
  }

  if (bodyPoints.length === 0) return null;

  return {
    id: `word_${sertoWord.trim()}`,
    displaySerto: sertoWord.trim(),
    kind: "word",
    outlinePaths,
    bodyPoints,
    bodyBox: computeBoundingBox([bodyPoints]),
    expectedChunkCount: Math.max(1, expectedChunkCount),
    expectedInkLength: Math.max(expectedInkLength, 0.35),
    diacritics,
    viewBox: buildPaddedViewBox(outlineBounds, diacritics),
    baselineY: 0,
  };
}

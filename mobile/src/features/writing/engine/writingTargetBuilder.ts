import {
  canSertoJoinLeft,
  resolveSertoContextualForm,
  SertoContextualForm,
  splitSertoGraphemes,
} from "../../../engine/suraytLinguistics";
import { lookupDiacriticOutline, lookupFontOutline } from "../model/sertoFontOutlines";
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

function formatContextualLetterDisplay(char: string, form: SertoContextualForm): string {
  switch (form) {
    case "initial":
      return `${char}${ZWJ}`;
    case "medial":
      return `${ZWJ}${char}${ZWJ}`;
    case "final":
      return `${ZWJ}${char}`;
    case "isolated":
    default:
      return char;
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

export interface BuildLetterTargetOptions {
  form?: SertoContextualForm;
}

/**
 * Builds a stroke-order-free WritingTarget for a single Serto consonant directly
 * from NotoSansSyriacWestern-Regular.ttf outlines and interior body points.
 */
export function buildLetterTarget(
  letterChar: string,
  options: BuildLetterTargetOptions = {}
): WritingTarget | null {
  const trimmed = letterChar.trim();
  const baseCode = trimmed.codePointAt(0);
  if (!baseCode) return null;

  const form = options.form ?? "isolated";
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
  const inherentDot = INHERENT_CONSONANT_DOTS[baseCode];
  if (inherentDot) {
    const midX = (fontOutline.minX + fontOutline.maxX) / 2;
    const anchor: StrokePoint = fontOutline.dotCenter
      ? { ...fontOutline.dotCenter }
      : { x: midX, y: inherentDot === "above" ? fontOutline.minY - 0.14 : fontOutline.maxY + 0.14 };
    diacritics.push({
      id: "letter_dot_0",
      placement: inherentDot,
      kind: "dot",
      anchor,
    });
  }

  const baseChar = String.fromCodePoint(baseCode);
  return {
    id: `letter_${baseCode.toString(16)}_${form}`,
    displaySerto: formatContextualLetterDisplay(baseChar, form),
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

    const form = resolveSertoContextualForm(graphemes, i);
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

    const glyphMidX = (fontOutline.minX + fontOutline.maxX) / 2 + offsetX;
    const topAnchor: StrokePoint = { x: glyphMidX, y: Math.min(fontOutline.minY - 0.16, -0.52) };
    const bottomAnchor: StrokePoint = { x: glyphMidX, y: Math.max(fontOutline.maxY + 0.14, 0.24) };

    const inherentDot = INHERENT_CONSONANT_DOTS[baseCode];
    if (inherentDot) {
      const anchor = fontOutline.dotCenter
        ? { x: fontOutline.dotCenter.x + offsetX, y: fontOutline.dotCenter.y }
        : inherentDot === "above"
          ? topAnchor
          : bottomAnchor;
      diacritics.push({
        id: `w_${i}_dot_0`,
        placement: inherentDot,
        kind: "dot",
        anchor,
      });
    }

    if (includeVowels && chars.length > 1) {
      for (let cIdx = 1; cIdx < chars.length; cIdx += 1) {
        const markCode = chars[cIdx].codePointAt(0);
        if (!markCode) continue;
        const markMeta = SERTO_DIACRITIC_META[markCode];
        if (!markMeta) continue;
        const anchor = markMeta.placement === "above" ? topAnchor : bottomAnchor;
        const markOutline = lookupDiacriticOutline(markCode);
        if (markOutline && markOutline.svgPath) {
          outlinePaths.push({
            id: `w_mark_outline_${i}_${cIdx}`,
            d: markOutline.svgPath,
            offsetX: anchor.x,
            offsetY: anchor.y,
          });
        }
        diacritics.push({
          id: `w_${i}_mark_${cIdx}`,
          placement: markMeta.placement,
          kind: markMeta.kind,
          anchor,
        });
      }
    }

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

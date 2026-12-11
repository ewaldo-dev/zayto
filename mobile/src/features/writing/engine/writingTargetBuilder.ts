import {
  canSertoJoinLeft,
  resolveSertoContextualForm,
  SertoContextualForm,
  splitSertoGraphemes,
} from "../../../engine/suraytLinguistics";
import {
  FontGlyphOutline,
  lookupDiacriticOutline,
  lookupFontOutline,
} from "../model/sertoFontOutlines";
import { lookupDiacriticTemplate, lookupGlyphTemplate } from "../model/sertoStrokeGlyphs";
import {
  BodyCoveragePoint,
  BoundingBox,
  DiacriticPlacement,
  PositionedSvgOutline,
  StrokePoint,
  TargetDiacritic,
  WritingTarget,
} from "../model/writingTypes";
import { computeBoundingBox, pointDistance } from "./strokeGeometry";

const ZWJ = "\u200D";
const UNJOINED_CHUNK_GAP = 0.08;
const VIEWBOX_PADDING_X = 0.22;
const VIEWBOX_PADDING_Y = 0.24;
const MIN_VIEWBOX_WIDTH = 1.05;
const MIN_VIEWBOX_HEIGHT = 1.1;

function translatePoint(pt: StrokePoint, dx: number, dy: number): StrokePoint {
  return { x: pt.x + dx, y: pt.y + dy };
}

function translateStroke(stroke: readonly StrokePoint[], dx: number, dy: number): StrokePoint[] {
  return stroke.map((p) => translatePoint(p, dx, dy));
}

function makeDotStroke(anchor: StrokePoint): StrokePoint[][] {
  return [
    [
      { x: anchor.x, y: anchor.y },
      { x: anchor.x - 0.01, y: anchor.y + 0.01 },
    ],
  ];
}

function createInherentDiacritic(
  id: string,
  placement: DiacriticPlacement,
  anchor: StrokePoint
): TargetDiacritic {
  return {
    id,
    placement,
    kind: "dot",
    anchor,
    strokes: makeDotStroke(anchor),
  };
}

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

/**
 * Resolves the exact evaluation centerline strokes for a glyph.
 * Prefers the true medial-axis centerlines extracted directly from NotoSansSyriacWestern.ttf
 * so the rendered SVG outline and the evaluated path match 1-to-1.
 */
function resolveGlyphCenterline(
  fontOutline: FontGlyphOutline | null,
  fallbackStrokes: readonly (readonly StrokePoint[])[]
): StrokePoint[][] {
  if (fontOutline && fontOutline.centerlineStrokes.length > 0) {
    return fontOutline.centerlineStrokes.map((s) => s.map((p) => ({ x: p.x, y: p.y })));
  }
  return fallbackStrokes.map((s) => s.map((p) => ({ x: p.x, y: p.y })));
}

function buildPaddedViewBox(
  skeletonStrokes: readonly (readonly StrokePoint[])[],
  diacritics: readonly TargetDiacritic[],
  outlineBounds: readonly BoundingBox[]
): BoundingBox {
  const allStrokes: (readonly StrokePoint[])[] = [
    ...skeletonStrokes,
    ...diacritics.flatMap((d) => d.strokes),
    ...outlineBounds.map((b) => [
      { x: b.minX, y: b.minY },
      { x: b.minX + b.width, y: b.minY + b.height },
    ]),
    [
      { x: 0, y: -0.58 },
      { x: 0, y: 0.28 },
    ],
  ];
  const raw = computeBoundingBox(allStrokes);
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
 * Builds a unified WritingTarget for a single Serto consonant in a specific contextual form,
 * pairing the exact TTF SVG outline with its medial-axis RTL centerline.
 */
export function buildLetterTarget(
  letterChar: string,
  options: BuildLetterTargetOptions = {}
): WritingTarget | null {
  const trimmed = letterChar.trim();
  const baseCode = trimmed.codePointAt(0);
  if (!baseCode) return null;

  const form = options.form ?? "isolated";
  const { template, usedFallback } = lookupGlyphTemplate(baseCode, form);
  if (!template) return null;

  const fontOutline = lookupFontOutline(baseCode, form);
  const skeletonStrokes = resolveGlyphCenterline(fontOutline, template.skeletonStrokes);
  const diacritics: TargetDiacritic[] = [];
  const outlinePaths: PositionedSvgOutline[] = [];
  const outlineBounds: BoundingBox[] = [];

  if (fontOutline && fontOutline.svgPath) {
    outlinePaths.push({
      id: `outline_${baseCode.toString(16)}_${form}`,
      d: fontOutline.svgPath,
      offsetX: 0,
      offsetY: 0,
    });
    outlineBounds.push({
      minX: fontOutline.minX,
      minY: fontOutline.minY,
      width: Math.max(fontOutline.maxX - fontOutline.minX, 0.05),
      height: Math.max(fontOutline.maxY - fontOutline.minY, 0.05),
    });
  }

  (template.inherentDiacritics ?? []).forEach((placement, idx) => {
    const fallbackAnchor =
      placement === "above" ? { ...template.topAnchor } : { ...template.bottomAnchor };
    const anchor = fontOutline?.dotCenter ? { ...fontOutline.dotCenter } : fallbackAnchor;
    diacritics.push(createInherentDiacritic(`letter_dot_${idx}`, placement, anchor));
  });

  const bodyPoints: BodyCoveragePoint[] = (fontOutline?.bodyPoints ?? []).map((p) => ({
    x: p.x,
    y: p.y,
    r: p.r,
  }));

  const baseChar = String.fromCodePoint(baseCode);
  return {
    id: `letter_${baseCode.toString(16)}_${form}`,
    displaySerto: formatContextualLetterDisplay(baseChar, form),
    kind: "letter",
    outlinePaths,
    skeletonStrokes,
    bodyPoints,
    hasClosedLoop: Boolean(fontOutline?.hasClosedLoop),
    diacritics,
    viewBox: buildPaddedViewBox(skeletonStrokes, diacritics, outlineBounds),
    baselineY: 0,
    usedFallbackForm: usedFallback,
  };
}

export interface BuildWordTargetOptions {
  /** Include Zow'e vowel marks attached to consonants (defaults to true). */
  includeVowels?: boolean;
}

/**
 * Composes a multi-letter Serto word into a unified WritingTarget on-the-fly:
 * - Resolves contextual forms via SYRIAC_RIGHT_JOIN_ONLY.
 * - Places exact TTF SVG outlines along baseline y = 0 using authentic advance widths.
 * - Stitches joined letters into continuous RTL skeleton chunks for bidirectional evaluation.
 * - Attaches inherent consonant dots and optional Zow'e marks to top/bottom anchors.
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
  const skeletonStrokes: StrokePoint[][] = [];
  const bodyPoints: BodyCoveragePoint[] = [];
  const diacritics: TargetDiacritic[] = [];
  let hasClosedLoop = false;
  let usedFallbackForm = false;

  let cursorX = 0;
  let activeChunk: StrokePoint[] | null = null;

  for (let i = 0; i < graphemes.length; i += 1) {
    const grapheme = graphemes[i];
    const chars = Array.from(grapheme);
    const baseCode = chars[0]?.codePointAt(0);
    if (!baseCode) continue;

    const form = resolveSertoContextualForm(graphemes, i);
    const { template, usedFallback } = lookupGlyphTemplate(baseCode, form);
    if (!template) continue;
    if (usedFallback) usedFallbackForm = true;

    const fontOutline = lookupFontOutline(baseCode, form);
    const joinsFromPrev = i > 0 && canSertoJoinLeft(graphemes[i - 1]);
    const offsetX = i > 0 && !joinsFromPrev ? cursorX - UNJOINED_CHUNK_GAP : cursorX;

    if (fontOutline && fontOutline.svgPath) {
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
      if (fontOutline.hasClosedLoop) {
        hasClosedLoop = true;
      }
    }

    const localStrokes = resolveGlyphCenterline(fontOutline, template.skeletonStrokes);
    const placedStrokes = localStrokes.map((s) => translateStroke(s, offsetX, 0));
    const mergedGlyphStroke = placedStrokes.flat();

    if (joinsFromPrev && activeChunk && mergedGlyphStroke.length > 0) {
      const tail = activeChunk[activeChunk.length - 1];
      const skipFirst = pointDistance(tail, mergedGlyphStroke[0]) < 0.03;
      activeChunk.push(...(skipFirst ? mergedGlyphStroke.slice(1) : mergedGlyphStroke));
    } else if (mergedGlyphStroke.length > 0) {
      activeChunk = [...mergedGlyphStroke];
      skeletonStrokes.push(activeChunk);
    }

    const glyphMidX = fontOutline
      ? (fontOutline.minX + fontOutline.maxX) / 2 + offsetX
      : template.topAnchor.x + offsetX;
    const topAnchor: StrokePoint = {
      x: glyphMidX,
      y: fontOutline ? Math.min(fontOutline.minY - 0.16, -0.52) : template.topAnchor.y,
    };
    const bottomAnchor: StrokePoint = {
      x: glyphMidX,
      y: fontOutline ? Math.max(fontOutline.maxY + 0.14, 0.24) : template.bottomAnchor.y,
    };

    (template.inherentDiacritics ?? []).forEach((placement, idx) => {
      const anchor = fontOutline?.dotCenter
        ? translatePoint(fontOutline.dotCenter, offsetX, 0)
        : placement === "above"
          ? topAnchor
          : bottomAnchor;
      diacritics.push(createInherentDiacritic(`w_${i}_dot_${idx}`, placement, anchor));
    });

    if (includeVowels && chars.length > 1) {
      for (let cIdx = 1; cIdx < chars.length; cIdx += 1) {
        const markCode = chars[cIdx].codePointAt(0);
        if (!markCode) continue;
        const markTemplate = lookupDiacriticTemplate(markCode);
        if (!markTemplate) continue;
        const anchor = markTemplate.placement === "above" ? topAnchor : bottomAnchor;
        const markOutline = lookupDiacriticOutline(markCode);
        if (markOutline && markOutline.svgPath) {
          outlinePaths.push({
            id: `w_mark_outline_${i}_${cIdx}`,
            d: markOutline.svgPath,
            offsetX: anchor.x,
            offsetY: anchor.y,
          });
        }
        const markStrokes = markTemplate.strokes.map((s) => translateStroke(s, anchor.x, anchor.y));
        diacritics.push({
          id: `w_${i}_mark_${cIdx}`,
          placement: markTemplate.placement,
          kind: markTemplate.kind,
          anchor,
          strokes: markStrokes,
        });
      }
    }

    const advance = fontOutline?.advanceWidth ?? template.advanceWidth;
    const joinsToNext = i < graphemes.length - 1 && canSertoJoinLeft(grapheme);
    cursorX = offsetX - advance;
    if (!joinsToNext) {
      activeChunk = null;
    }
  }

  if (skeletonStrokes.length === 0) return null;

  return {
    id: `word_${sertoWord.trim()}`,
    displaySerto: sertoWord.trim(),
    kind: "word",
    outlinePaths,
    skeletonStrokes,
    bodyPoints,
    hasClosedLoop,
    diacritics,
    viewBox: buildPaddedViewBox(skeletonStrokes, diacritics, outlineBounds),
    baselineY: 0,
    usedFallbackForm,
  };
}

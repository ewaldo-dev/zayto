import { getSertoTextStyle } from "../../theme/typography";
import { DICT_LAYOUT_HEIGHTS } from "./dictionaryFormatters";
import type { PreparedDictionaryEntry } from "./dictionaryModel";

/** Measures that decide where row text wraps. */
export interface DictionaryRowMetrics {
  /** Width of the word list, including its side padding. */
  listWidth: number;
  fontScale: number;
}

export type DictionaryRowLanguage = "nl" | "surayt";

export const DEFAULT_ROW_METRICS: DictionaryRowMetrics = { listWidth: 360, fontScale: 1 };
export const DICT_ROW_MARGIN_BOTTOM = 7;

const COMPACT_MIN_HEIGHT = DICT_LAYOUT_HEIGHTS.wordCompact - DICT_ROW_MARGIN_BOTTOM;

// Fixed space in `DictionaryWordRow` and its list, always counting the A-Z rail and the audio button.
const LIST_PADDING = 16 + 46;
const ROW_CHROME = 24 + 53;
const ROW_VERTICAL_CHROME = 20;
const COMPACT_MARGIN = 8;
const COLUMN_GAPS = COMPACT_MARGIN + 8;
const STACKED_GAPS = 10;
const MAX_SERTO_SHARE = 0.46;

const PRIMARY_FONT_SIZE = 15;
const SECONDARY_FONT_SIZE = 13;
const PRIMARY_LINE_HEIGHT = 20;
const SECONDARY_LINE_HEIGHT = 18;
const SERTO_FONT_SIZE = Number(getSertoTextStyle("sm").fontSize);
const SERTO_LINE_HEIGHT = Number(getSertoTextStyle("sm").lineHeight);
const SERTO_VERTICAL_PADDING = 4;
const SERTO_SIDE_PADDING = 12;
/** The thin spaces that `padSertoText` puts around the text. */
const SERTO_EDGE_SPACES_EM = 0.4;

interface GlyphWidths {
  narrow: RegExp;
  wide: RegExp;
  /** Widths in em of a narrow, a wide, and any other glyph. */
  em: readonly [narrow: number, wide: number, other: number];
  /** Room in em for the wider last letter of a word. */
  wordEm: number;
  spaceEm: number;
}

// Rounded up from the bundled Noto fonts, so a row is sooner too tall than too short.
const LATIN_GLYPHS: GlyphWidths = {
  narrow: /[ijlIJf.,:;!()'"\u2018\u2019/-]/,
  wide: /[mwMWDGHNOQU\u2026]/,
  em: [0.35, 0.9, 0.62],
  wordEm: 0,
  spaceEm: 0.27,
};
const SERTO_GLYPHS: GlyphWidths = {
  narrow: /[\u0710\u0715\u0719\u071D\u0722\u0728\u072A]/,
  wide: /[\u0713\u0714\u0717\u0721\u0723]/,
  em: [0.33, 0.82, 0.6],
  wordEm: 0.3,
  spaceEm: 0.27,
};
/** Vowel signs and joiners that take no width of their own. */
const COMBINING_MARKS_RE = /[\u0300-\u036F\u0730-\u074A\u200C\u200D]/g;

function measureWords(text: string, glyphs: GlyphWidths, fontSize: number): number[] {
  const [narrow, wide, other] = glyphs.em;
  return text
    .replace(COMBINING_MARKS_RE, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      let em = glyphs.wordEm;
      for (const char of word) {
        em += glyphs.narrow.test(char) ? narrow : glyphs.wide.test(char) ? wide : other;
      }
      return em * fontSize;
    });
}

/** Lines that words take when they wrap between words, or inside a word that never fits. */
export function countWrappedLines(
  wordWidths: readonly number[],
  spaceWidth: number,
  maxWidth: number
): number {
  let lines = 0;
  let used = Infinity;
  for (const width of wordWidths) {
    if (used + spaceWidth + width <= maxWidth) {
      used += spaceWidth + width;
      continue;
    }
    const wordLines = Math.max(1, Math.ceil(width / maxWidth));
    lines += wordLines;
    used = width - (wordLines - 1) * maxWidth;
  }
  return lines;
}

/** One text of a row: whether each word fits a width, and how tall the text gets there. */
function measureText(text: string, glyphs: GlyphWidths, fontSize: number, lineHeight: number) {
  const words = measureWords(text, glyphs, fontSize);
  const space = glyphs.spaceEm * fontSize;
  return {
    hasText: words.length > 0,
    longestWord: Math.max(0, ...words),
    lineWidth: words.reduce((sum, width) => sum + width, Math.max(0, words.length - 1) * space),
    getHeight: (width: number) => countWrappedLines(words, space, width) * lineHeight,
  };
}

// The chrome of `DictionarySectionHeader`.
const HEADER_FONT_SIZE = 13;
const HEADER_SUBTITLE_FONT_SIZE = 11;
const HEADER_LINE_HEIGHT = 18;
const HEADER_VERTICAL_CHROME = 16;
const HEADER_GAP = 8;
/** The chevron of a letter header and its gap. */
const HEADER_CHEVRON = 18;
/** The bundled glyph widths are of the regular face; headers are bold. */
const BOLD_WIDTH_FACTOR = 1.1;

/** Estimated height of a section header, whose title wraps instead of being cut off. */
export function resolveDictionaryHeaderHeight(
  { title, subtitle, letter }: { title: string; subtitle: string; letter?: string },
  { listWidth, fontScale }: DictionaryRowMetrics
): number {
  const boldScale = fontScale * BOLD_WIDTH_FACTOR;
  const measure = (text: string, fontSize: number) =>
    measureText(text, LATIN_GLYPHS, fontSize * boldScale, HEADER_LINE_HEIGHT * fontScale);
  const titleWidth =
    listWidth -
    LIST_PADDING -
    HEADER_GAP -
    measure(subtitle, HEADER_SUBTITLE_FONT_SIZE).lineWidth -
    (letter ? HEADER_CHEVRON : 0);
  const height = measure(title, HEADER_FONT_SIZE).getHeight(Math.max(1, titleWidth));
  return Math.max(DICT_LAYOUT_HEIGHTS.header, Math.ceil(height + HEADER_VERTICAL_CHROME));
}

/**
 * Estimates the height of a row before it renders, so the list knows its offsets for A-Z jumps.
 * The row uses the estimate as its minimum height. If the real text needs more, the row grows and
 * nothing is cut off, but a jump can then land slightly beside its target.
 */
export function resolveDictionaryRowLayout(
  item: PreparedDictionaryEntry,
  { listWidth, fontScale }: DictionaryRowMetrics,
  primaryLanguage: DictionaryRowLanguage
): { isStacked: boolean; height: number } {
  const translation = item.entry.word.translationNl;
  const [primary, secondary] =
    primaryLanguage === "surayt"
      ? [item.displayLatin, translation]
      : [translation, item.displayLatin];
  const contentWidth = Math.max(1, listWidth - LIST_PADDING - ROW_CHROME);
  const primaryText = measureText(
    primary,
    LATIN_GLYPHS,
    PRIMARY_FONT_SIZE * fontScale,
    PRIMARY_LINE_HEIGHT * fontScale
  );
  const secondaryText = measureText(
    secondary,
    LATIN_GLYPHS,
    SECONDARY_FONT_SIZE * fontScale,
    SECONDARY_LINE_HEIGHT * fontScale
  );
  const serto = measureText(
    item.displaySerto,
    SERTO_GLYPHS,
    SERTO_FONT_SIZE * fontScale,
    SERTO_LINE_HEIGHT * fontScale
  );

  const sertoSides = SERTO_SIDE_PADDING + SERTO_EDGE_SPACES_EM * SERTO_FONT_SIZE * fontScale;

  const getTextHeight = (width: number) =>
    1 + primaryText.getHeight(width) + secondaryText.getHeight(width);
  const getSertoHeight = (width: number) =>
    serto.hasText ? serto.getHeight(width - sertoSides) + SERTO_VERTICAL_PADDING : 0;

  const maxSertoColumn = (contentWidth - COMPACT_MARGIN) * MAX_SERTO_SHARE;
  const sertoColumn = serto.hasText ? Math.min(serto.lineWidth + sertoSides, maxSertoColumn) : 0;
  const textColumn = contentWidth - COLUMN_GAPS - sertoColumn;
  // A word that breaks in the middle is hard to read, and in Serto it also loses its joins.
  const isWordTooWide =
    Math.max(primaryText.longestWord, secondaryText.longestWord) > textColumn ||
    serto.longestWord + sertoSides > maxSertoColumn;

  if (item.isStacked || isWordTooWide) {
    const width = contentWidth - STACKED_GAPS;
    const height = ROW_VERTICAL_CHROME + getTextHeight(width) + 4 + getSertoHeight(width);
    return { isStacked: true, height: Math.ceil(height) };
  }
  const height =
    ROW_VERTICAL_CHROME + Math.max(getTextHeight(textColumn), getSertoHeight(sertoColumn));
  return { isStacked: false, height: Math.max(COMPACT_MIN_HEIGHT, Math.ceil(height)) };
}

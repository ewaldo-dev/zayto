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
const STACKED_MIN_HEIGHT = DICT_LAYOUT_HEIGHTS.wordStacked - DICT_ROW_MARGIN_BOTTOM;

// Fixed space in `DictionaryWordRow` and its list, always counting the A-Z rail and the audio button.
const LIST_PADDING = 16 + 46;
const ROW_CHROME = 24 + 53;
const ROW_VERTICAL_CHROME = 20;
const COLUMN_GAPS = 16;
const STACKED_GAPS = 10;
const MAX_SERTO_SHARE = 0.46;

// Average glyph widths, on the wide side, so a row is sooner too tall than too short.
const PRIMARY_CHAR_WIDTH = 9.3;
const SECONDARY_CHAR_WIDTH = 7.4;
const SERTO_CHAR_WIDTH = 11;
const PRIMARY_LINE_HEIGHT = 20;
const SECONDARY_LINE_HEIGHT = 18;
const SERTO_LINE_HEIGHT = Number(getSertoTextStyle("sm").lineHeight);
const SERTO_VERTICAL_PADDING = 4;
const SERTO_SIDE_PADDING = 12;
const SYRIAC_MARKS_RE = /[\u0730-\u074A\s]/g;

/** Lines that text takes when it breaks between words, or inside a word that never fits. */
export function countWrappedLines(text: string, charsPerLine: number): number {
  const limit = Math.max(1, Math.floor(charsPerLine));
  let lines = 0;
  let used = limit;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (used + 1 + word.length <= limit) {
      used += 1 + word.length;
      continue;
    }
    const wordLines = Math.ceil(word.length / limit);
    lines += wordLines;
    used = word.length - (wordLines - 1) * limit;
  }
  return lines;
}

function longestWordLength(text: string): number {
  return Math.max(0, ...text.split(/\s+/).map((word) => word.length));
}

/**
 * Estimates the height of a row before it renders. The list needs exact offsets for A-Z jumps, and
 * the row uses the same height as its minimum, so an estimate that is too low never cuts off text.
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
  const sertoWidth =
    item.displaySerto.replace(SYRIAC_MARKS_RE, "").length * SERTO_CHAR_WIDTH * fontScale +
    SERTO_SIDE_PADDING;

  const getTextHeight = (width: number) =>
    fontScale *
    (countWrappedLines(primary, width / (PRIMARY_CHAR_WIDTH * fontScale)) * PRIMARY_LINE_HEIGHT +
      countWrappedLines(secondary, width / (SECONDARY_CHAR_WIDTH * fontScale)) *
        SECONDARY_LINE_HEIGHT);
  const getSertoHeight = (width: number) =>
    item.displaySerto
      ? Math.ceil(sertoWidth / width) * SERTO_LINE_HEIGHT * fontScale + SERTO_VERTICAL_PADDING
      : 0;

  const sertoColumn = item.displaySerto
    ? Math.min(sertoWidth, (contentWidth - COLUMN_GAPS) * MAX_SERTO_SHARE)
    : 0;
  const textColumn = contentWidth - COLUMN_GAPS - sertoColumn;
  const isWordTooWide =
    longestWordLength(primary) * PRIMARY_CHAR_WIDTH * fontScale > textColumn ||
    longestWordLength(secondary) * SECONDARY_CHAR_WIDTH * fontScale > textColumn;

  if (item.isStacked || isWordTooWide) {
    const width = contentWidth - STACKED_GAPS;
    const height = ROW_VERTICAL_CHROME + 1 + getTextHeight(width) + 4 + getSertoHeight(width);
    return { isStacked: true, height: Math.max(STACKED_MIN_HEIGHT, Math.ceil(height)) };
  }
  const height =
    ROW_VERTICAL_CHROME + Math.max(1 + getTextHeight(textColumn), getSertoHeight(sertoColumn || 1));
  return { isStacked: false, height: Math.max(COMPACT_MIN_HEIGHT, Math.ceil(height)) };
}

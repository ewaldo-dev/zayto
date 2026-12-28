import { TextStyle } from "react-native";

export const SURAYT_FONTS = {
  latinRegular: "NotoSans-Regular",
  latinBold: "NotoSans-Bold",
  sertoRegular: "NotoSansSyriacWestern-Regular",
} as const;

export const SERTO_FONT_SCALE = 1.45; // +45% optical scale for open, legible Serto
export const SERTO_LINE_HEIGHT_SCALE = 1.55; // +55% lineHeight so Zow'e vowels never clip or collide

export type TypographyVariant = "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "hero";

export const BASE_LATIN_SIZES: Record<TypographyVariant, { fontSize: number; lineHeight: number }> =
  {
    xs: { fontSize: 12, lineHeight: 17 },
    sm: { fontSize: 14, lineHeight: 20 },
    md: { fontSize: 16, lineHeight: 23 },
    lg: { fontSize: 19, lineHeight: 27 },
    xl: { fontSize: 22, lineHeight: 31 },
    "2xl": { fontSize: 27, lineHeight: 37 },
    hero: { fontSize: 34, lineHeight: 46 },
  };

const SYRIAC_UNICODE_REGEX = /[\u0700-\u074F]/;
const THIN_SPACE = "\u2009";
const NBSP = "\u00A0";
const COMBINING_MARKS_REGEX = /[\u0730-\u074A\u0711\u0300-\u036F\u2009]/g;

const VARIANT_ORDER: readonly TypographyVariant[] = ["xs", "sm", "md", "lg", "xl", "2xl", "hero"];

/**
 * Counts visible base glyphs and spaces, excluding zero-width Syriac Zow'e combining marks
 * and thin-space padding so vocalized Serto is measured by visual width rather than code units.
 */
export function countVisibleBaseChars(text?: string | null): number {
  if (!text) return 0;
  return Array.from(text.replace(COMBINING_MARKS_REGEX, "")).length;
}

export interface AdaptiveVariantOptions {
  serto?: string | null;
  latin?: string | null;
  mode?: "dual" | "serto_only" | "latin_only";
}

/**
 * Steps down a base typography variant based on the visual length of only the visible script(s).
 * Clamps Serto to at least "lg" (28px) so Zow'e vowels stay legible, unless baseVariant is smaller.
 */
export function resolveAdaptiveVariant(
  baseVariant: TypographyVariant,
  { serto, latin, mode = "dual" }: AdaptiveVariantOptions
): TypographyVariant {
  const baseIdx = VARIANT_ORDER.indexOf(baseVariant);
  if (baseIdx <= 0) return baseVariant;

  const measureSerto = mode !== "latin_only" && Boolean(serto?.trim());
  const measureLatin = mode !== "serto_only" && Boolean(latin?.trim());

  const sertoLen = measureSerto ? countVisibleBaseChars(serto?.trim()) : 0;
  const latinLen = measureLatin ? countVisibleBaseChars(latin?.trim()) : 0;

  let stepDown = 0;
  if (sertoLen > 30 || latinLen > 38) {
    stepDown = 3;
  } else if (sertoLen > 18 || latinLen > 24) {
    stepDown = 2;
  } else if (sertoLen > 10 || latinLen > 14) {
    stepDown = 1;
  }

  const floorVariant: TypographyVariant = measureSerto ? "lg" : "md";
  const floorIdx = Math.min(baseIdx, VARIANT_ORDER.indexOf(floorVariant));
  const targetIdx = Math.max(floorIdx, baseIdx - stepDown);

  return VARIANT_ORDER[targetIdx];
}

/**
 * Prevents awkward single-word orphan wraps on multi-word lines by joining the last two words
 * with a non-breaking space (\u00A0, natively present in NotoSansSyriacWestern-Regular.ttf)
 * only when the combined pair stays compact enough to avoid 320px overflow.
 * Processes each line independently so explicit "\n" line breaks are always preserved.
 */
export function preventOrphanWrap(text?: string | null): string {
  if (!text) return "";
  return text
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      const tokens = trimmed.split(/[ \t]+/);
      if (tokens.length < 3) return line;

      const prev = tokens[tokens.length - 2];
      const last = tokens[tokens.length - 1];
      const lastLen = countVisibleBaseChars(last);
      const combinedLen = countVisibleBaseChars(prev) + 1 + lastLen;
      const shouldGlue = (lastLen <= 6 && combinedLen <= 16) || combinedLen <= 14;
      if (!shouldGlue) return line;

      return line.replace(/[ \t]+(\S+)[ \t]*$/, `${NBSP}$1`);
    })
    .join("\n");
}

/**
 * Strips parenthetical Syriac grammatical annotations such as (ܐܬܹ), (ܐܰܬ݂), (ܥܡ)
 * and stray kashida/tatweel connectors from a Serto string.
 */
export function cleanSertoDisplay(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/\s*\((?![\d.,\-+/\s]+\))[^)]*\)/g, "")
    .replace(/\u0640/g, "")
    .replace(/(?:^|\s)[IVXLCDM]+(?=\s|$)/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Wraps Serto text with a Unicode Thin Space on both sides so Android StaticLayout/Skia
 * reserves horizontal pixel width for cursive Serto overhangs and Zow'e marks.
 */
export function padSertoText(text?: string | null): string {
  if (!text) return "";
  const trimmed = text.trim();
  if (!trimmed) return "";
  return `${THIN_SPACE}${trimmed}${THIN_SPACE}`;
}

/**
 * Detects whether a string contains Western Syriac (Serto) Unicode characters.
 */
export function containsSyriacScript(text?: string | null): boolean {
  if (!text) return false;
  return SYRIAC_UNICODE_REGEX.test(text);
}

/**
 * Generates the Android-safe TextStyle for Western Syriac (Serto) script
 * with +45% fontSize, +55% lineHeight, and safe horizontal padding.
 */
export function getSertoTextStyle(variant: TypographyVariant = "md", _bold = false): TextStyle {
  const base = BASE_LATIN_SIZES[variant];
  const scaledFontSize = Math.round(base.fontSize * SERTO_FONT_SCALE);
  const scaledLineHeight = Math.round(scaledFontSize * SERTO_LINE_HEIGHT_SCALE);

  // Always use NotoSansSyriacWestern-Regular: Bold collapses fine Serto loops and Zow'e dots
  return {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: scaledFontSize,
    lineHeight: scaledLineHeight,
    writingDirection: "rtl",
    includeFontPadding: true,
    paddingTop: 4,
    paddingBottom: 4,
    paddingHorizontal: 6,
  };
}

/**
 * Generates the TextStyle for Latin Surayt transliteration (including š, ḥ, ṭ, ṣ, ḏ, ṯ).
 */
export function getLatinTextStyle(variant: TypographyVariant = "md", bold = false): TextStyle {
  const base = BASE_LATIN_SIZES[variant];
  return {
    fontFamily: bold ? SURAYT_FONTS.latinBold : SURAYT_FONTS.latinRegular,
    fontSize: base.fontSize,
    lineHeight: base.lineHeight,
    writingDirection: "ltr",
  };
}

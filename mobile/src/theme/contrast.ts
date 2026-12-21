export type RgbColor = readonly [number, number, number];

const HEX_COLOR_RE = /^#([0-9a-fA-F]{6})$/;
const RGBA_COLOR_RE = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9]*\.?[0-9]+)\s*\)$/;

function channelToLinear(channel: number): number {
  const normalized = channel / 255;
  return normalized <= 0.03928 ? normalized / 12.92 : Math.pow((normalized + 0.055) / 1.055, 2.4);
}

/**
 * Parses a `#RRGGBB` hex string into RGB byte components.
 */
export function parseHexColor(hex: string): RgbColor {
  const match = HEX_COLOR_RE.exec(hex.trim());
  if (!match) {
    throw new Error(`Expected #RRGGBB hex color, received "${hex}"`);
  }
  const raw = match[1];
  return [
    parseInt(raw.slice(0, 2), 16),
    parseInt(raw.slice(2, 4), 16),
    parseInt(raw.slice(4, 6), 16),
  ];
}

/**
 * Resolves a `#RRGGBB` or `rgba(r, g, b, a)` foreground color composited over an opaque
 * `#RRGGBB` background color.
 */
export function parseColorOver(color: string, backgroundHex: string): RgbColor {
  const trimmed = color.trim();
  if (HEX_COLOR_RE.test(trimmed)) {
    return parseHexColor(trimmed);
  }
  const rgbaMatch = RGBA_COLOR_RE.exec(trimmed);
  if (!rgbaMatch) {
    throw new Error(`Unsupported color format "${color}"`);
  }
  const fg: RgbColor = [Number(rgbaMatch[1]), Number(rgbaMatch[2]), Number(rgbaMatch[3])];
  const alpha = Math.max(0, Math.min(1, Number(rgbaMatch[4])));
  const bg = parseHexColor(backgroundHex);
  return [
    Math.round(fg[0] * alpha + bg[0] * (1 - alpha)),
    Math.round(fg[1] * alpha + bg[1] * (1 - alpha)),
    Math.round(fg[2] * alpha + bg[2] * (1 - alpha)),
  ];
}

/**
 * Computes WCAG 2.1 relative luminance for an sRGB color.
 */
export function relativeLuminance(rgb: RgbColor): number {
  return (
    0.2126 * channelToLinear(rgb[0]) +
    0.7152 * channelToLinear(rgb[1]) +
    0.0722 * channelToLinear(rgb[2])
  );
}

/**
 * Computes the WCAG 2.1 contrast ratio between a foreground color (hex or rgba)
 * and an opaque background color (hex).
 */
export function contrastRatio(foreground: string, backgroundHex: string): number {
  const fgLum = relativeLuminance(parseColorOver(foreground, backgroundHex));
  const bgLum = relativeLuminance(parseHexColor(backgroundHex));
  const lighter = Math.max(fgLum, bgLum);
  const darker = Math.min(fgLum, bgLum);
  return (lighter + 0.05) / (darker + 0.05);
}

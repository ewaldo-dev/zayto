import { DiacriticKind, DiacriticPlacement } from "./writingTypes";

export interface DiacriticMeta {
  codePoint: number;
  placement: DiacriticPlacement;
  kind: DiacriticKind;
  /** True for consonant sound modifiers (Rukokho/Qushoyo/tilde) that define letter identity. */
  isConsonantModifier?: boolean;
}

/**
 * Inherent consonant dot placements for Western Syriac letters that carry a built-in dot.
 */
export const INHERENT_CONSONANT_DOTS: Readonly<Record<number, DiacriticPlacement>> = {
  0x0714: "below", // Gomal-j (Garshuni, dot tucked inside arch)
  0x0715: "below", // Dolath
  0x072a: "above", // Rish
};

/**
 * Normalizes alternate Unicode combining dot codepoints found in surayt.db to their
 * canonical Syriac font glyph equivalents in sertoFontOutlines.json.
 */
export function normalizeDiacriticOutlineCode(codePoint: number): number {
  if (codePoint === 0x0323) return 0x073c;
  if (codePoint === 0x0307) return 0x0741;
  return codePoint;
}

/**
 * Western Syriac consonant modifiers (Rukokho, Qushoyo, dot/tilde below), Zow'e vowels, and Seyome.
 */
export const SERTO_DIACRITIC_META: Readonly<Record<number, DiacriticMeta>> = {
  0x0730: { codePoint: 0x0730, placement: "above", kind: "vowel_mark" }, // Pthoho above
  0x0731: { codePoint: 0x0731, placement: "below", kind: "vowel_mark" }, // Pthoho below
  0x0733: { codePoint: 0x0733, placement: "above", kind: "vowel_mark" }, // Zqofo above
  0x0734: { codePoint: 0x0734, placement: "below", kind: "vowel_mark" }, // Zqofo below
  0x0736: { codePoint: 0x0736, placement: "above", kind: "vowel_mark" }, // Rboso above
  0x0737: { codePoint: 0x0737, placement: "below", kind: "vowel_mark" }, // Rboso below
  0x0739: { codePoint: 0x0739, placement: "below", kind: "vowel_mark" }, // Dotted Zlama below
  0x073a: { codePoint: 0x073a, placement: "above", kind: "vowel_mark" }, // Hboso above
  0x073b: { codePoint: 0x073b, placement: "below", kind: "vowel_mark" }, // Hboso below
  0x073c: { codePoint: 0x073c, placement: "below", kind: "dot", isConsonantModifier: true }, // Dot below
  0x073d: { codePoint: 0x073d, placement: "above", kind: "vowel_mark" }, // Esoso above
  0x073e: { codePoint: 0x073e, placement: "below", kind: "vowel_mark" }, // Esoso below
  0x0741: { codePoint: 0x0741, placement: "above", kind: "dot", isConsonantModifier: true }, // Qushoyo
  0x0742: { codePoint: 0x0742, placement: "below", kind: "dot", isConsonantModifier: true }, // Rukokho
  0x0307: { codePoint: 0x0307, placement: "above", kind: "dot", isConsonantModifier: true }, // Dot above alt
  0x0308: { codePoint: 0x0308, placement: "above", kind: "double_dot" }, // Seyome
  0x0323: { codePoint: 0x0323, placement: "below", kind: "dot", isConsonantModifier: true }, // Dot below alt
  0x0330: { codePoint: 0x0330, placement: "below", kind: "tilde", isConsonantModifier: true }, // Tilde below
};

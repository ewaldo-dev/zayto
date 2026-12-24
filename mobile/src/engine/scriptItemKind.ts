export type ScriptItemKind = "base_letter" | "variant" | "vowel";

export const SCRIPT_VARIANT_ORDERS: ReadonlySet<number> = new Set([3, 5, 6, 8, 12, 17, 24, 29, 31]);

interface ScriptLetterRef {
  id: string;
  orderSyriac: number;
}

interface ScriptVowelRef {
  id: string;
}

export function isScriptVariantOrder(orderSyriac: number): boolean {
  return SCRIPT_VARIANT_ORDERS.has(orderSyriac);
}

export function resolveScriptItemKind(
  itemId: string,
  itemType: "letter" | "vowel" | undefined,
  letters: readonly ScriptLetterRef[],
  vowels: readonly ScriptVowelRef[]
): ScriptItemKind {
  if (itemType === "vowel") return "vowel";
  if (vowels.some((vowel) => vowel.id === itemId)) return "vowel";
  const letter = letters.find((candidate) => candidate.id === itemId);
  if (letter && isScriptVariantOrder(letter.orderSyriac)) return "variant";
  return "base_letter";
}

export function requiredScriptPillars(kind: ScriptItemKind): number {
  return kind === "base_letter" ? 2 : 1;
}

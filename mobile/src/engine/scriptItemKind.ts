export type ScriptItemKind = "base_letter" | "variant" | "vowel";

export const SCRIPT_VARIANT_ORDERS: ReadonlySet<number> = new Set([3, 5, 6, 8, 12, 17, 24, 29, 31]);

export function isScriptVariantOrder(orderSyriac: number): boolean {
  return SCRIPT_VARIANT_ORDERS.has(orderSyriac);
}

export function isScriptVariantLetter(letter: {
  orderSyriac: number;
  isVariant?: boolean | number | null;
}): boolean {
  if (typeof letter.isVariant === "boolean") return letter.isVariant;
  if (typeof letter.isVariant === "number") return letter.isVariant === 1;
  return isScriptVariantOrder(letter.orderSyriac);
}

export function requiredScriptPillars(kind: ScriptItemKind): number {
  return kind === "base_letter" ? 2 : 1;
}

const ALLOWED_PROPER_NOUNS = new Set(["Tur", "Abdin", "Berlijn", "Kerstmis", "Qëryono", "II"]);

/** Words after the first that start with a capital but are not a known proper noun. */
export function findIllegalTitleCaps(title: string): string[] {
  return title
    .split(/\s+/)
    .map((word) => word.replace(/[.,!?:;()&]/g, ""))
    .slice(1)
    .filter((word) => word.length >= 2 && /^[A-Z]/.test(word) && !ALLOWED_PROPER_NOUNS.has(word));
}

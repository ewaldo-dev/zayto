import { cleanLatinDisplay } from "../../engine/suraytLinguistics";

export const DICT_LAYOUT_HEIGHTS = {
  quickLinks: 46,
  header: 40,
  wordCompact: 69,
  wordStacked: 125,
} as const;

export const DICTIONARY_SEARCH_EXAMPLES = ["huis", "slomo", "bayto"] as const;

const SERTO_SYNONYM_SEPARATOR_RE = /[,;܆/]/;

/**
 * Maps a vertical touch coordinate inside the A-Z rail to a clamped alphabet index.
 */
export function resolveAlphabetIndexFromY(
  relativeY: number,
  railHeight: number,
  itemCount: number,
  paddingVertical = 6
): number {
  if (itemCount <= 0) return -1;
  const usableHeight = Math.max(1, railHeight - paddingVertical * 2);
  const adjustedY = relativeY - paddingVertical;
  const ratio = adjustedY / usableHeight;
  const rawIndex = Math.floor(ratio * itemCount);
  return Math.max(0, Math.min(itemCount - 1, rawIndex));
}

/**
 * Y center of a rendered rail letter: its proportional position, kept inside the rail.
 */
export function resolveRailLetterCenterY(
  index: number,
  itemCount: number,
  railHeight: number,
  slotHeight: number,
  paddingVertical = 6
): number {
  const usableHeight = Math.max(1, railHeight - paddingVertical * 2);
  const proportional = paddingVertical + ((index + 0.5) / Math.max(1, itemCount)) * usableHeight;
  const minCenter = paddingVertical + slotHeight / 2;
  const maxCenter = Math.max(minCenter, railHeight - paddingVertical - slotHeight / 2);
  return Math.max(minCenter, Math.min(maxCenter, proportional));
}

/**
 * Picks the rail letters that fit without overlapping. The active letter wins over the
 * first and last letter, which win over the evenly spaced letters in between.
 */
export function resolveVisibleRailIndices(
  itemCount: number,
  railHeight: number,
  slotHeight: number,
  activeIndex = -1,
  paddingVertical = 6
): number[] {
  const usableHeight = railHeight - paddingVertical * 2;
  if (itemCount <= 0 || usableHeight <= 0) return [];
  const pitch = usableHeight / itemCount;
  const all = Array.from({ length: itemCount }, (_, index) => index);
  if (pitch >= slotHeight) return all;

  const step = Math.ceil(slotHeight / pitch);
  const candidates = [activeIndex, 0, itemCount - 1, ...all.filter((index) => index % step === 0)];
  const visible: number[] = [];
  const centerOf = (index: number) =>
    resolveRailLetterCenterY(index, itemCount, railHeight, slotHeight, paddingVertical);
  for (const index of candidates) {
    if (index < 0 || index >= itemCount) continue;
    if (visible.every((other) => Math.abs(centerOf(other) - centerOf(index)) >= slotHeight)) {
      visible.push(index);
    }
  }
  return visible.sort((a, b) => a - b);
}

/**
 * Maps a tap to the closest rendered letter so tapping a letter selects exactly that letter.
 */
export function resolveNearestRailIndex(
  relativeY: number,
  visibleIndices: readonly number[],
  itemCount: number,
  railHeight: number,
  slotHeight: number,
  paddingVertical = 6
): number {
  let nearest = -1;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const index of visibleIndices) {
    const center = resolveRailLetterCenterY(
      index,
      itemCount,
      railHeight,
      slotHeight,
      paddingVertical
    );
    const distance = Math.abs(relativeY - center);
    if (distance < nearestDistance) {
      nearest = index;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/**
 * Formats a Dutch word count label ("1 woord" / "1.835 woorden").
 */
export function formatWordCountLabel(count: number): string {
  return count === 1 ? "1 woord" : `${count.toLocaleString("nl-NL")} woorden`;
}

export interface LessonSectionTitleDetails {
  label: string;
  includesOrderIndex: boolean;
}

/**
 * Formats a lesson title without duplicating an existing "Les X:" or "Hoofdstuk X:" prefix
 * and reports whether the resulting label visibly contains `orderIndex`.
 */
export function formatLessonSectionTitleDetails(
  lessonTitleNl: string | null | undefined,
  orderIndex: number
): LessonSectionTitleDetails {
  const trimmed = (lessonTitleNl ?? "").trim();
  if (!trimmed) {
    return { label: `Les ${orderIndex}`, includesOrderIndex: true };
  }
  const prefixed = /^(?:les|hoofdstuk)\s+(\d+)/i.exec(trimmed);
  if (prefixed) {
    return {
      label: trimmed,
      includesOrderIndex: Number(prefixed[1]) === orderIndex,
    };
  }
  return { label: `Les ${orderIndex}: ${trimmed}`, includesOrderIndex: true };
}

/**
 * Formats a lesson title without duplicating an existing "Les X:" or "Hoofdstuk X:" prefix.
 */
export function formatLessonSectionTitle(
  lessonTitleNl: string | null | undefined,
  orderIndex: number
): string {
  return formatLessonSectionTitleDetails(lessonTitleNl, orderIndex).label;
}

/**
 * Decides whether a dictionary row should stack its Serto text onto a full-width
 * line beneath the Dutch/Latin text so synonym pairs and longer forms never truncate.
 */
export function shouldStackSertoRow(cleanedSerto: string): boolean {
  const trimmed = cleanedSerto.trim();
  if (!trimmed) return false;
  if (SERTO_SYNONYM_SEPARATOR_RE.test(trimmed)) return true;

  const baseOnly = trimmed.replace(/[\u0730-\u074A]/g, "");
  const parts = baseOnly.split(/\s+/).filter(Boolean);
  if (parts.length >= 2 && baseOnly.length > 13) return true;
  return baseOnly.length > 16;
}

/**
 * Maps gender codes to Dutch labels.
 */
export function formatGenderNl(gender?: string | null): string | null {
  if (!gender) return null;
  const normalized = gender.trim().toLowerCase();
  if (normalized === "m" || normalized === "masculine") return "Mannelijk";
  if (normalized === "f" || normalized === "feminine") return "Vrouwelijk";
  if (normalized === "pl" || normalized === "plural") return "Meervoud";
  return gender;
}

/**
 * Derives an honest Dutch word-type label from verified database attributes,
 * avoiding mislabeling multi-word expressions as nouns.
 */
export function formatWordTypeNl(
  word: {
    partOfSpeech?: string | null;
    suraytLat: string;
    gender?: string | null;
    pluralLat?: string | null;
  },
  hasConjugations: boolean
): string | null {
  const pos = (word.partOfSpeech ?? "").trim().toLowerCase();
  if (pos === "verb" || hasConjugations) {
    return "Werkwoord";
  }

  const hasNounGrammar = Boolean(word.gender?.trim() || word.pluralLat?.trim());
  if (hasNounGrammar) {
    return "Zelfstandig naamwoord";
  }

  const cleanedLat = cleanLatinDisplay(word.suraytLat);
  const primaryVariant = cleanedLat.split(/[,;/]/)[0]?.trim() ?? "";
  if (/\s+/.test(primaryVariant)) {
    return "Uitdrukking";
  }

  return null;
}

/**
 * Formats lesson-order context for a word opened from the dictionary.
 * Words without an active path lesson are labeled as extra vocabulary; words
 * whose earliest active lesson comes later than the learner's active lesson get
 * a "Komt later" hint, omitting the lesson number when a lesson pill already shows it.
 */
export function formatLessonOrderContextNl(
  wordEarliestLessonOrder: number | null | undefined,
  activeLessonOrder: number | null | undefined,
  options: { lessonNumberVisible?: boolean } = {}
): string | null {
  if (wordEarliestLessonOrder == null) {
    return "Extra woordenschat";
  }
  if (activeLessonOrder == null) {
    return null;
  }
  if (wordEarliestLessonOrder > activeLessonOrder) {
    return options.lessonNumberVisible
      ? "Komt later"
      : `Komt later (Les ${wordEarliestLessonOrder})`;
  }
  return null;
}

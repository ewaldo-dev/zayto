/** The one Dutch status for what comes before the start point of the learner (ADR-029). */
export const BEFORE_START_LABEL_NL = "Vóór je startpunt";

export interface ChapterCounts {
  passedChapters: number;
  skippedChapters: number;
  resumedChapters: number;
  beforeStartChapters?: number;
}

/**
 * The one Dutch text for chapter counts once chapters were skipped, without the parts that are
 * zero. Null while nothing was ever skipped, so callers keep their plain "4/4".
 */
export function formatChapterCountsNl(counts: ChapterCounts): string | null {
  const { passedChapters, skippedChapters, resumedChapters, beforeStartChapters = 0 } = counts;
  if (skippedChapters + resumedChapters + beforeStartChapters === 0) return null;
  return [
    passedChapters > 0 ? `${passedChapters} gehaald` : null,
    skippedChapters > 0 ? `${skippedChapters} overgeslagen` : null,
    resumedChapters > 0 ? `${resumedChapters} bezig` : null,
    beforeStartChapters > 0 ? `${beforeStartChapters} vóór je startpunt` : null,
  ]
    .filter((part) => part !== null)
    .join(", ");
}

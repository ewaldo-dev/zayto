export interface ChapterCounts {
  passedChapters: number;
  skippedChapters: number;
  resumedChapters: number;
}

/**
 * The one Dutch text for chapter counts once chapters were skipped, without the parts that are
 * zero. Null while nothing was ever skipped, so callers keep their plain "4/4".
 */
export function formatChapterCountsNl(counts: ChapterCounts): string | null {
  const { passedChapters, skippedChapters, resumedChapters } = counts;
  if (skippedChapters + resumedChapters === 0) return null;
  return [
    passedChapters > 0 ? `${passedChapters} gehaald` : null,
    skippedChapters > 0 ? `${skippedChapters} overgeslagen` : null,
    resumedChapters > 0 ? `${resumedChapters} bezig` : null,
  ]
    .filter((part) => part !== null)
    .join(", ");
}

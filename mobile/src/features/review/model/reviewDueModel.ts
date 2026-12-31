export const REVIEW_WORD_BATCH_SIZE = 10;
export const MAX_MIXED_SCRIPT_STEPS = 2;
export const MAX_SCRIPT_ONLY_STEPS = 8;

export interface PlannedReviewCounts {
  wordCount: number;
  scriptCount: number;
  totalCount: number;
}

/**
 * Single source of truth for the planned word/script composition of a due review round.
 */
export function resolvePlannedReviewCounts(
  wordDue: number,
  scriptDue: number
): PlannedReviewCounts {
  const safeWordDue = Math.max(0, Math.floor(wordDue));
  const safeScriptDue = Math.max(0, Math.floor(scriptDue));
  const wordCount = Math.min(REVIEW_WORD_BATCH_SIZE, safeWordDue);
  const scriptCount = Math.min(
    safeScriptDue,
    safeWordDue > 0 ? MAX_MIXED_SCRIPT_STEPS : MAX_SCRIPT_ONLY_STEPS
  );
  return { wordCount, scriptCount, totalCount: wordCount + scriptCount };
}

export function formatMistakesNl(count: number): string {
  return count === 1 ? "1 fout" : `${count} fouten`;
}

/** The call to redo the mistakes: learners look for the word "fouten". */
export function formatPracticeMistakesNl(count: number): string {
  return count === 1 ? "Oefen je fout" : `Oefen je ${formatMistakesNl(count)}`;
}

export function formatDueCountsNl(wordDue: number, scriptDue: number): string {
  const words = Math.max(0, Math.floor(wordDue));
  const script = Math.max(0, Math.floor(scriptDue));
  if (words === 0 && script === 0) return "Alles bijgewerkt";
  const wordLabel = `${words} ${words === 1 ? "woord" : "woorden"}`;
  const scriptLabel = `${script} ${script === 1 ? "teken" : "tekens"}`;
  if (words > 0 && script > 0) return `${wordLabel} en ${scriptLabel}`;
  return words > 0 ? wordLabel : scriptLabel;
}

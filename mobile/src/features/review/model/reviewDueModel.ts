import { getSrsItemPolicy } from "../../../engine/srsItemPolicy";

export const REVIEW_WORD_BATCH_SIZE = 10;
export const MAX_MIXED_SCRIPT_STEPS = 2;
export const MAX_SCRIPT_ONLY_STEPS = 8;
export const MAX_MIXED_PARADIGM_STEPS = 2;
export const MAX_PARADIGM_ONLY_STEPS = 4;

export interface PlannedReviewCounts {
  wordCount: number;
  scriptCount: number;
  paradigmCount: number;
  totalCount: number;
}

/**
 * Single source of truth for the planned word/script/paradigm composition of a due review round.
 */
export function resolvePlannedReviewCounts(
  wordDue: number,
  scriptDue: number,
  paradigmDue = 0
): PlannedReviewCounts {
  const safeWordDue = Math.max(0, Math.floor(wordDue));
  const safeScriptDue = Math.max(0, Math.floor(scriptDue));
  const safeParadigmDue = getSrsItemPolicy("conjugation").schedulable
    ? Math.max(0, Math.floor(paradigmDue))
    : 0;
  const wordCount = Math.min(REVIEW_WORD_BATCH_SIZE, safeWordDue);
  const scriptCount = Math.min(
    safeScriptDue,
    safeWordDue > 0 ? MAX_MIXED_SCRIPT_STEPS : MAX_SCRIPT_ONLY_STEPS
  );
  const hasOtherDue = wordCount > 0 || scriptCount > 0;
  const paradigmCount = Math.min(
    safeParadigmDue,
    hasOtherDue ? MAX_MIXED_PARADIGM_STEPS : MAX_PARADIGM_ONLY_STEPS
  );
  return {
    wordCount,
    scriptCount,
    paradigmCount,
    totalCount: wordCount + scriptCount + paradigmCount,
  };
}

export function formatMistakesNl(count: number): string {
  return count === 1 ? "1 fout" : `${count} fouten`;
}

/** The call to redo the mistakes: learners look for the word "fouten". */
export function formatPracticeMistakesNl(count: number): string {
  return count === 1 ? "Oefen je fout" : `Oefen je ${formatMistakesNl(count)}`;
}

export function formatDueCountsNl(wordDue: number, scriptDue: number, paradigmDue = 0): string {
  const words = Math.max(0, Math.floor(wordDue));
  const script = Math.max(0, Math.floor(scriptDue));
  const paradigms = Math.max(0, Math.floor(paradigmDue));
  const parts: string[] = [];
  if (words > 0) parts.push(`${words} ${words === 1 ? "woord" : "woorden"}`);
  if (script > 0) parts.push(`${script} ${script === 1 ? "teken" : "tekens"}`);
  if (paradigms > 0) parts.push(`${paradigms} ${paradigms === 1 ? "rijtje" : "rijtjes"}`);
  if (parts.length === 0) return "Alles bijgewerkt";
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} en ${parts[1]}`;
  return `${parts[0]}, ${parts[1]} en ${parts[2]}`;
}

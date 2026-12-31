import { REVIEW_WORD_BATCH_SIZE } from "./reviewDueModel";

const REVIEW_SESSION_PATHNAME = "/review-session" as const;

/** The words that fit in one mistakes round. Every count in the UI uses this same limit. */
export function limitMissedWords(wordIds: readonly string[]): string[] {
  return [...new Set(wordIds)].slice(0, REVIEW_WORD_BATCH_SIZE);
}

/** Practice round with exactly the given words. From a lesson it returns without a summary. */
export function buildMissedWordsHref(wordIds: readonly string[], from?: "lesson") {
  return {
    pathname: REVIEW_SESSION_PATHNAME,
    params: {
      mode: "struggle",
      words: limitMissedWords(wordIds).join(","),
      ...(from && { from }),
    },
  };
}

/** Empty when the link names no words, which means a normal round. */
export function parseMissedWordIds(words: string | undefined): string[] {
  const ids = (words ?? "").split(",").map((id) => id.trim());
  return limitMissedWords(ids.filter(Boolean));
}

export function buildDueReviewHref() {
  return { pathname: REVIEW_SESSION_PATHNAME, params: { mode: "due" } };
}

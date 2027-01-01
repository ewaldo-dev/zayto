import type {
  ChapterStoryProgress,
  LessonWithProgress,
  StoryTokenGlossEntry,
  StoryWordGloss,
} from "../../../core/db/repositories";
import type { SentenceRow } from "../../../db/schema";
import { normalizeTokenForOverlap } from "../../../engine/dialogueSelector";
import { cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import {
  ChapterStoryDefinition,
  STORY_CONTENTS,
  StoryComprehensionQuestion,
} from "./chapterStoryCurriculum";
import type { LearningPathDefinition } from "../../../engine/learningPathDefinition";
import { getLearningPath } from "../../../engine/learningPathMeta";

let cachedStories: {
  path: LearningPathDefinition;
  stories: readonly ChapterStoryDefinition[];
} | null = null;

/** The stories of the current learning path, in story order. Same objects for the same path. */
export function getChapterStories(): readonly ChapterStoryDefinition[] {
  const path = getLearningPath();
  if (cachedStories?.path !== path) {
    const stories = STORY_CONTENTS.flatMap((content) => {
      const afterLessonId = path.storyPlacements[content.id];
      return afterLessonId ? [{ ...content, afterLessonId }] : [];
    });
    cachedStories = { path, stories };
  }
  return cachedStories.stories;
}

export type ChapterStoryRailState = "locked" | "available" | "completed";
export type StoryReadingMode = "reading" | "question_review" | "post_completion_review";

export function canToggleSentenceNl(mode: StoryReadingMode): boolean {
  return mode === "post_completion_review";
}

export function canShowModalSentenceNl(mode: StoryReadingMode): boolean {
  return mode === "reading";
}

export function resolveSentenceNlVisibility(
  mode: StoryReadingMode,
  sentenceId: string,
  showAllPostReviewNl: boolean,
  openPostReviewIds: ReadonlySet<string>
): boolean {
  if (mode !== "post_completion_review") return false;
  return showAllPostReviewNl || openPostReviewIds.has(sentenceId);
}

export interface StoryTextToken {
  text: string;
  isWord: boolean;
  gloss: StoryWordGloss | null;
  isUnknownCore: boolean;
}

export interface StorySentenceViewModel {
  sentence: SentenceRow;
  latinTokens: StoryTextToken[];
  sertoTokens: StoryTextToken[];
  sentenceGlosses: StoryWordGloss[];
}

export interface ShuffledStoryQuestion {
  id: string;
  promptNl: string;
  optionsNl: string[];
  correctOptionNl: string;
  explanationNl: string;
}

const SYRIAC_VOWEL_AND_MARK_RE = /[\u0730-\u074A\u0711\u0300-\u036F\u0640\u200C\u200D]/g;
const SYRIAC_PUNCT_EDGE_RE = /^[^\u0710-\u072F]+|[^\u0710-\u072F]+$/g;
const SERTO_PROCLITIC_PREFIXES = ["ܒ", "ܕ", "ܠ", "ܘ"];

export function getChapterStoryById(storyId: string | undefined): ChapterStoryDefinition | null {
  if (!storyId) return null;
  return getChapterStories().find((story) => story.id === storyId) ?? null;
}

export function getChapterStoryAfterLesson(
  lessonId: string | undefined
): ChapterStoryDefinition | null {
  if (!lessonId) return null;
  return getChapterStories().find((story) => story.afterLessonId === lessonId) ?? null;
}

export function estimateStoryMinutes(sentenceCount: number): number {
  if (sentenceCount <= 0) return 1;
  return Math.max(2, Math.min(8, Math.ceil(sentenceCount / 5)));
}

export function resolveChapterStoryStatus(
  story: ChapterStoryDefinition,
  anchorLesson: LessonWithProgress | undefined,
  completedStories: Record<string, ChapterStoryProgress>
): ChapterStoryRailState {
  if (completedStories[story.id]) {
    return "completed";
  }
  if (anchorLesson?.chapterState === "passed") {
    return "available";
  }
  return "locked";
}

/**
 * Strips Western Syriac Zow'e vowel marks, diacritics, and edge punctuation
 * to produce a normalized unvocalized consonant skeleton for matching Serto tokens.
 */
export function normalizeSertoToken(raw: string): string {
  return cleanSertoDisplay(raw)
    .replace(SYRIAC_VOWEL_AND_MARK_RE, "")
    .replace(SYRIAC_PUNCT_EDGE_RE, "")
    .trim();
}

function isTokenEntryUnknownCore(
  entry: StoryTokenGlossEntry | undefined,
  knownWordIds: ReadonlySet<string>
): boolean {
  if (!entry || !entry.isCore || !entry.primaryGloss) return false;
  if (entry.linkedWordIds.length === 0) return false;
  return !entry.linkedWordIds.some((id) => knownWordIds.has(id));
}

function buildSertoGlossMap(
  entries: readonly StoryTokenGlossEntry[]
): Map<string, StoryTokenGlossEntry> {
  const map = new Map<string, StoryTokenGlossEntry>();
  for (const entry of entries) {
    const rawSerto = entry.primaryGloss?.suraytSertoUnvocalized || entry.primaryGloss?.suraytSerto;
    if (!rawSerto) continue;
    for (const part of rawSerto.split(/[\s,،/]+/)) {
      const norm = normalizeSertoToken(part);
      if (norm.length >= 2 && !map.has(norm)) {
        map.set(norm, entry);
      }
    }
  }
  return map;
}

function matchSertoEntry(
  rawWord: string,
  sertoMap: Map<string, StoryTokenGlossEntry>
): StoryTokenGlossEntry | undefined {
  const norm = normalizeSertoToken(rawWord);
  if (!norm) return undefined;
  const direct = sertoMap.get(norm);
  if (direct) return direct;

  // Try stripping 1 or 2 leading proclitic letters (b/d/l/w), e.g., ܒܒܰܝܬܐ -> ܒܝܬܐ
  for (const prefix of SERTO_PROCLITIC_PREFIXES) {
    if (norm.startsWith(prefix) && norm.length >= 3) {
      const stripped = norm.slice(prefix.length);
      const hit = sertoMap.get(stripped);
      if (hit) return hit;
      for (const secondPrefix of SERTO_PROCLITIC_PREFIXES) {
        if (stripped.startsWith(secondPrefix) && stripped.length >= 3) {
          const hit2 = sertoMap.get(stripped.slice(secondPrefix.length));
          if (hit2) return hit2;
        }
      }
    }
  }
  return undefined;
}

/**
 * Tokenizes a narrative sentence into tappable Latin and Serto tokens with
 * deterministic word glosses and `isUnknownCore` highlighting (1C-2).
 */
export function buildStorySentenceViewModel(
  sentence: SentenceRow,
  tokenEntries: readonly StoryTokenGlossEntry[],
  knownWordIds: ReadonlySet<string>
): StorySentenceViewModel {
  const latinEntryMap = new Map<string, StoryTokenGlossEntry>();
  for (const entry of tokenEntries) {
    latinEntryMap.set(entry.tokenNorm, entry);
  }
  const sertoEntryMap = buildSertoGlossMap(tokenEntries);

  // Split Latin text into non-whitespace word tokens (layout uses columnGap).
  const latinSegments = sentence.suraytLat.split(/\s+/).filter((seg) => seg.length > 0);
  const latinTokens: StoryTextToken[] = latinSegments.map((seg) => {
    const norm = normalizeTokenForOverlap(seg);
    const entry = norm ? latinEntryMap.get(norm) : undefined;
    const gloss = entry?.primaryGloss ?? null;
    return {
      text: seg,
      isWord: true,
      gloss,
      isUnknownCore: isTokenEntryUnknownCore(entry, knownWordIds),
    };
  });

  // Split Serto text by whitespace so each word keeps its intra-word cursive joining intact
  const cleanedSerto = cleanSertoDisplay(sentence.suraytSerto);
  const sertoWords = cleanedSerto ? cleanedSerto.split(/\s+/).filter((w) => w.length > 0) : [];
  const sertoTokens: StoryTextToken[] = sertoWords.map((word) => {
    const entry = matchSertoEntry(word, sertoEntryMap);
    const gloss = entry?.primaryGloss ?? null;
    return {
      text: word,
      isWord: true,
      gloss,
      isUnknownCore: isTokenEntryUnknownCore(entry, knownWordIds),
    };
  });

  // Build deduplicated list of linked glosses for the per-sentence "Woorden" pill
  const seenGlossIds = new Set<string>();
  const unknownGlosses: StoryWordGloss[] = [];
  const knownGlosses: StoryWordGloss[] = [];
  for (const entry of tokenEntries) {
    if (!entry.primaryGloss) continue;
    if (seenGlossIds.has(entry.primaryGloss.wordId)) continue;
    seenGlossIds.add(entry.primaryGloss.wordId);
    if (isTokenEntryUnknownCore(entry, knownWordIds)) {
      unknownGlosses.push(entry.primaryGloss);
    } else {
      knownGlosses.push(entry.primaryGloss);
    }
  }

  return {
    sentence,
    latinTokens,
    sertoTokens,
    sentenceGlosses: [...unknownGlosses, ...knownGlosses],
  };
}

/**
 * Shuffles comprehension question options per session using Fisher-Yates so learners
 * cannot memorize fixed button positions across replays.
 */
export function buildShuffledStoryQuestions(
  questions: readonly StoryComprehensionQuestion[],
  randomFn: () => number = Math.random
): ShuffledStoryQuestion[] {
  return questions.map((q) => {
    const options = [q.correctOptionNl, ...q.distractorsNl];
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(randomFn() * (i + 1));
      const tmp = options[i];
      options[i] = options[j];
      options[j] = tmp;
    }
    return {
      id: q.id,
      promptNl: q.promptNl,
      optionsNl: options,
      correctOptionNl: q.correctOptionNl,
      explanationNl: q.explanationNl,
    };
  });
}

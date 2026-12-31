import {
  alphabetRepository,
  analyticsRepository,
  DueReviewCard,
  missedWordsRepository,
  wordRepository,
} from "../../../core/db/repositories";
import type { SkillPillar, WordRow } from "../../../db/schema";
import { splitSertoGraphemes } from "../../../engine/suraytLinguistics";
import { useAppStore } from "../../../store/useAppStore";
import { buildMixedReviewBatch, ReviewSessionMode, ReviewStep } from "./reviewBatchBuilder";
import { resolvePlannedReviewCounts } from "./reviewDueModel";

export interface InitialReviewBatch {
  steps: ReviewStep[];
  wordCount: number;
  scriptCount: number;
}

/** False when the question of this skill cannot be shown to this learner now. */
function canAskPillar(pillar: SkillPillar, word: WordRow, silentMode: boolean): boolean {
  if (pillar === "listening") return !silentMode && Boolean(word.audioUrl);
  if (pillar === "serto_reading") {
    const isLatinOnly = useAppStore.getState().scriptMode === "latin_only";
    return !isLatinOnly && splitSertoGraphemes(word.suraytSerto).length > 0;
  }
  return true;
}

/** The given words, each set to ask the skill that went wrong today. */
function loadMissedCards(wordIds: readonly string[], silentMode: boolean): DueReviewCard[] {
  const cards = analyticsRepository.getReviewCardsByIds(wordIds);
  const missed = missedWordsRepository.getMissedToday();
  const pillarById = new Map(missed.map(({ wordId, skillPillar }) => [wordId, skillPillar]));
  return cards.map((card) => {
    const pillar = pillarById.get(card.word.id);
    if (!pillar || !canAskPillar(pillar, card.word, silentMode)) return card;
    return { ...card, preferredPillar: pillar };
  });
}

function loadPracticeCards(
  mode: Exclude<ReviewSessionMode, "due">,
  missedWordIds: readonly string[],
  silentMode: boolean
): DueReviewCard[] {
  switch (mode) {
    case "missed":
      return loadMissedCards(missedWordIds, silentMode);
    case "struggle":
      return analyticsRepository.getStruggleReviewCards(10);
    case "early":
      return analyticsRepository.getLearnedPracticeQueue(10);
  }
}

/** The steps of one round, built from the cards that the mode asks for. */
export function loadReviewBatch(
  mode: ReviewSessionMode,
  silentMode: boolean,
  writingMuted: boolean,
  missedWordIds: readonly string[]
): InitialReviewBatch {
  const pool = wordRepository.getDistractorPool(80);

  if (mode !== "due") {
    const cards = loadPracticeCards(mode, missedWordIds, silentMode);
    const result = buildMixedReviewBatch({
      mode,
      silentMode,
      writingMuted,
      wordDue: cards.length,
      scriptDue: 0,
      wordCards: cards,
      scriptCards: [],
      wordPool: pool,
      allLetters: [],
      allVowels: [],
      planned: { wordCount: cards.length, scriptCount: 0, totalCount: cards.length },
    });
    return { steps: result.steps, wordCount: result.wordCount, scriptCount: result.scriptCount };
  }

  const wordDue = analyticsRepository.countDueWords();
  const scriptDue = analyticsRepository.getDueScriptReviewCount();
  const planned = resolvePlannedReviewCounts(wordDue, scriptDue);
  const wordCards = analyticsRepository.getDueReviewQueue(planned.wordCount);
  const scriptCards =
    planned.scriptCount > 0 ? analyticsRepository.getDueScriptReviewQueue(planned.scriptCount) : [];
  const result = buildMixedReviewBatch({
    mode,
    silentMode,
    writingMuted,
    wordDue,
    scriptDue,
    wordCards,
    scriptCards,
    wordPool: pool,
    allLetters: scriptCards.length ? alphabetRepository.getAllLetters("syriac") : [],
    allVowels: scriptCards.length ? alphabetRepository.getAllVowels() : [],
    planned,
  });
  return { steps: result.steps, wordCount: result.wordCount, scriptCount: result.scriptCount };
}

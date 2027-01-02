import {
  alphabetRepository,
  analyticsRepository,
  DueReviewCard,
  missedWordsRepository,
  paradigmProgressRepository,
  paradigmRepository,
  wordRepository,
} from "../../../core/db/repositories";
import type { SkillPillar, WordRow } from "../../../db/schema";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import { readSertoAccess } from "../../../engine/learningProgressReader";
import type { SertoAccess } from "../../../engine/scriptReadiness";
import { splitSertoGraphemes } from "../../../engine/suraytLinguistics";
import { useAppStore } from "../../../store/useAppStore";
import {
  buildMixedReviewBatch,
  type DueParadigmHydratedItem,
  ReviewSessionMode,
  ReviewStep,
} from "./reviewBatchBuilder";
import { collectCategoryForms } from "../../paradigms/model/paradigmDistractors";
import { resolvePlannedReviewCounts } from "./reviewDueModel";

export interface InitialReviewBatch {
  steps: ReviewStep[];
  wordCount: number;
  scriptCount: number;
  paradigmCount: number;
}

/** False when the question of this skill cannot be shown to this learner now. */
function canAskPillar(
  pillar: SkillPillar,
  word: WordRow,
  silentMode: boolean,
  access: SertoAccess
): boolean {
  if (pillar === "listening") return !silentMode && hasPlayableAudio(word);
  if (pillar === "serto_reading") {
    const isLatinOnly = useAppStore.getState().scriptMode === "latin_only";
    return (
      !isLatinOnly &&
      access.isOpen(word.suraytSerto) &&
      splitSertoGraphemes(word.suraytSerto).length > 0
    );
  }
  return true;
}

/** The given words, each set to ask the skill that went wrong today. */
function loadMissedCards(
  wordIds: readonly string[],
  silentMode: boolean,
  access: SertoAccess
): DueReviewCard[] {
  const cards = analyticsRepository.getReviewCardsByIds(wordIds);
  const missed = missedWordsRepository.getMissedToday();
  const pillarById = new Map(missed.map(({ wordId, skillPillar }) => [wordId, skillPillar]));
  return cards.map((card) => {
    const pillar = pillarById.get(card.word.id);
    if (!pillar || !canAskPillar(pillar, card.word, silentMode, access)) return card;
    return { ...card, preferredPillar: pillar };
  });
}

function loadPracticeCards(
  mode: Exclude<ReviewSessionMode, "due">,
  missedWordIds: readonly string[],
  silentMode: boolean,
  access: SertoAccess
): DueReviewCard[] {
  switch (mode) {
    case "missed":
      return loadMissedCards(missedWordIds, silentMode, access);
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
  const access = readSertoAccess();

  if (mode !== "due") {
    const cards = loadPracticeCards(mode, missedWordIds, silentMode, access);
    const result = buildMixedReviewBatch({
      mode,
      silentMode,
      writingMuted,
      scriptMode: useAppStore.getState().scriptMode,
      sertoAccess: access,
      wordDue: cards.length,
      scriptDue: 0,
      paradigmDue: 0,
      wordCards: cards,
      scriptCards: [],
      paradigmItems: [],
      wordPool: pool,
      allLetters: [],
      allVowels: [],
      planned: {
        wordCount: cards.length,
        scriptCount: 0,
        paradigmCount: 0,
        totalCount: cards.length,
      },
    });
    return {
      steps: result.steps,
      wordCount: result.wordCount,
      scriptCount: result.scriptCount,
      paradigmCount: result.paradigmCount,
    };
  }

  const wordDue = analyticsRepository.countDueWords();
  const scriptDue = analyticsRepository.getDueScriptReviewCount();
  const paradigmDue = analyticsRepository.getDueParadigmReviewCount();
  const planned = resolvePlannedReviewCounts(wordDue, scriptDue, paradigmDue);
  const wordCards = analyticsRepository.getDueReviewQueue(planned.wordCount);
  const scriptCards =
    planned.scriptCount > 0 ? analyticsRepository.getDueScriptReviewQueue(planned.scriptCount) : [];

  const paradigmItems: DueParadigmHydratedItem[] = [];
  if (planned.paradigmCount > 0) {
    const dueParadigms = analyticsRepository.getDueParadigmReviewQueue(planned.paradigmCount);
    const allParadigms = paradigmRepository.getAllParadigmsWithForms();
    const progressByPid = paradigmProgressRepository.getFormProgressBatch(
      dueParadigms.map((p) => p.paradigmId)
    );
    for (const card of dueParadigms) {
      const group = paradigmRepository.getParadigmGroupById(card.paradigmId);
      const entry = group?.paradigms.find((p) => p.paradigm.id === card.paradigmId);
      if (!entry) continue;
      const siblingCandidate =
        group?.paradigms.find((p) => p.paradigm.id !== card.paradigmId) ?? null;
      const siblingEntry =
        siblingCandidate &&
        paradigmProgressRepository.hasLearnedSrsCard(siblingCandidate.paradigm.id)
          ? siblingCandidate
          : null;
      paradigmItems.push({
        card,
        entry,
        formProgress: progressByPid.get(card.paradigmId) ?? [],
        siblingEntry,
        categoryDistractorForms: collectCategoryForms(entry, allParadigms),
      });
    }
  }

  const result = buildMixedReviewBatch({
    mode,
    silentMode,
    writingMuted,
    scriptMode: useAppStore.getState().scriptMode,
    sertoAccess: access,
    wordDue,
    scriptDue,
    paradigmDue,
    wordCards,
    scriptCards,
    paradigmItems,
    wordPool: pool,
    allLetters: scriptCards.length ? alphabetRepository.getAllLetters("syriac") : [],
    allVowels: scriptCards.length ? alphabetRepository.getAllVowels() : [],
    planned,
  });
  return {
    steps: result.steps,
    wordCount: result.wordCount,
    scriptCount: result.scriptCount,
    paradigmCount: result.paradigmCount,
  };
}

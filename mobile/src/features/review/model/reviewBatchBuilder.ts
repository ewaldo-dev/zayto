import {
  AlphabetLetterItem,
  AlphabetVowelItem,
  DueReviewCard,
  DueScriptReviewCard,
} from "../../../core/db/repositories";
import { WordRow } from "../../../db/schema";
import { WordLessonStep } from "../../../engine/lessonSession";
import { interleaveByGroup } from "../../../engine/srsQueue";
import { VARIANT_TO_BASE_ORDER } from "../../alphabet/model/alphabetHubModel";
import { ReviewQuizSession } from "../../quiz/sessions/BaseQuizSession";
import { PlannedReviewCounts, resolvePlannedReviewCounts } from "./reviewDueModel";
import { buildScriptReviewStep, ScriptReviewStep } from "./scriptReviewStepBuilder";

export type ReviewSessionMode = "due" | "early" | "struggle" | "missed";
export type ReviewStep = WordLessonStep | ScriptReviewStep;

export function isScriptReviewStep(step: ReviewStep): step is ScriptReviewStep {
  return step.type === "script_review";
}

export function getReviewStepItemId(step: ReviewStep): string {
  return isScriptReviewStep(step) ? step.itemId : step.word.id;
}

function getWordGroupKeys({ word }: DueReviewCard): string[] {
  return [
    ...(word.lessonId ? [`lesson:${word.lessonId}`] : []),
    ...(word.rootRadicals ? [`root:${word.rootRadicals}`] : []),
  ];
}

/** A soft or extended letter is easily confused with the base letter it derives from. */
function getScriptGroupKeys({ letter }: DueScriptReviewCard): string[] {
  if (!letter) return [];
  return [`letter:${VARIANT_TO_BASE_ORDER[letter.orderSyriac] ?? letter.orderSyriac}`];
}

export function interleaveReviewSteps(
  wordSteps: readonly WordLessonStep[],
  scriptSteps: readonly ScriptReviewStep[]
): ReviewStep[] {
  if (!scriptSteps.length) return [...wordSteps];
  if (!wordSteps.length) return [...scriptSteps];
  const chunkSize = Math.max(1, Math.ceil(wordSteps.length / (scriptSteps.length + 1)));
  const mixed: ReviewStep[] = [];
  let scriptIndex = 0;
  for (let i = 0; i < wordSteps.length; i += 1) {
    mixed.push(wordSteps[i]);
    if ((i + 1) % chunkSize === 0 && scriptIndex < scriptSteps.length) {
      mixed.push(scriptSteps[scriptIndex]);
      scriptIndex += 1;
    }
  }
  while (scriptIndex < scriptSteps.length) {
    mixed.push(scriptSteps[scriptIndex]);
    scriptIndex += 1;
  }
  return mixed;
}

export interface MixedReviewBatchInput {
  mode: ReviewSessionMode;
  silentMode: boolean;
  writingMuted: boolean;
  wordDue: number;
  scriptDue: number;
  wordCards: readonly DueReviewCard[];
  scriptCards: readonly DueScriptReviewCard[];
  wordPool: readonly WordRow[];
  allLetters: readonly AlphabetLetterItem[];
  allVowels: readonly AlphabetVowelItem[];
  planned?: PlannedReviewCounts;
  rng?: () => number;
}

export function buildMixedReviewBatch(input: MixedReviewBatchInput): {
  steps: ReviewStep[];
  planned: PlannedReviewCounts;
  wordCount: number;
  scriptCount: number;
} {
  const planned = input.planned ?? resolvePlannedReviewCounts(input.wordDue, input.scriptDue);
  const allowScript = input.mode === "due" && planned.scriptCount > 0;
  const wordCards = interleaveByGroup(
    input.wordCards.slice(0, planned.wordCount),
    getWordGroupKeys
  );
  const scriptCards = interleaveByGroup(
    allowScript ? input.scriptCards.slice(0, planned.scriptCount) : [],
    getScriptGroupKeys
  );
  const wordSteps = new ReviewQuizSession(
    wordCards,
    [...input.wordPool],
    input.silentMode,
    input.writingMuted
  ).getSteps();
  const scriptSteps = scriptCards.flatMap((card, idx) => {
    const step = buildScriptReviewStep(
      card,
      input.allLetters,
      input.allVowels,
      idx + 1,
      input.silentMode,
      input.rng
    );
    return step ? [step] : [];
  });
  return {
    steps: interleaveReviewSteps(wordSteps, scriptSteps),
    planned,
    wordCount: wordSteps.length,
    scriptCount: scriptSteps.length,
  };
}

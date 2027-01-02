import {
  AlphabetLetterItem,
  AlphabetVowelItem,
  DueParadigmReviewCard,
  DueReviewCard,
  DueScriptReviewCard,
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../core/db/repositories";
import type { ScriptDisplayMode } from "../../../core/preferences/userPreferencesModel";
import type { ParadigmFormProgressRow, SkillPillar, WordRow } from "../../../db/schema";
import { WordLessonStep } from "../../../engine/lessonSession";
import { interleaveByGroup } from "../../../engine/srsQueue";
import { VARIANT_TO_BASE_ORDER } from "../../alphabet/model/alphabetHubModel";
import type { ParadigmQuestionStep } from "../../paradigms/model/paradigmLessonBuilder";
import {
  buildParadigmSrsQuestions,
  selectFormsForSrsTurn,
} from "../../paradigms/model/paradigmSrsSelector";
import type { ParadigmSiblingContext } from "../../paradigms/model/paradigmTypingEvaluator";
import { ReviewQuizSession } from "../../quiz/sessions/BaseQuizSession";
import { PlannedReviewCounts, resolvePlannedReviewCounts } from "./reviewDueModel";
import { buildScriptReviewStep, ScriptReviewStep } from "./scriptReviewStepBuilder";

export type ReviewSessionMode = "due" | "early" | "struggle" | "missed";

export interface ParadigmReviewQuestionStep {
  type: "paradigm_review";
  stepKey: string;
  paradigmId: string;
  entry: ParadigmEntry;
  question: ParadigmQuestionStep;
  siblingContext?: ParadigmSiblingContext;
  groupIndex: number;
  groupSize: number;
  isLastInGroup: boolean;
  isRetry?: boolean;
  repetitions: number;
  skillPillar: SkillPillar;
  options: [];
}

export interface DueParadigmHydratedItem {
  card: DueParadigmReviewCard;
  entry: ParadigmEntry;
  formProgress: ParadigmFormProgressRow[];
  siblingEntry: ParadigmEntry | null;
  categoryDistractorForms: ParadigmFormEntry[];
}

export type ReviewStep = WordLessonStep | ScriptReviewStep | ParadigmReviewQuestionStep;

export function isScriptReviewStep(step: ReviewStep): step is ScriptReviewStep {
  return step.type === "script_review";
}

export function isParadigmReviewStep(step: ReviewStep): step is ParadigmReviewQuestionStep {
  return step.type === "paradigm_review";
}

export function getReviewStepItemId(step: ReviewStep): string {
  if (isScriptReviewStep(step)) return step.itemId;
  if (isParadigmReviewStep(step)) return step.paradigmId;
  return step.word.id;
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
  scriptSteps: readonly ScriptReviewStep[],
  paradigmGroups: readonly (readonly ParadigmReviewQuestionStep[])[] = []
): ReviewStep[] {
  const base: ReviewStep[] = [];
  if (!scriptSteps.length) {
    base.push(...wordSteps);
  } else if (!wordSteps.length) {
    base.push(...scriptSteps);
  } else {
    const chunkSize = Math.max(1, Math.ceil(wordSteps.length / (scriptSteps.length + 1)));
    let scriptIndex = 0;
    for (let i = 0; i < wordSteps.length; i += 1) {
      base.push(wordSteps[i]);
      if ((i + 1) % chunkSize === 0 && scriptIndex < scriptSteps.length) {
        base.push(scriptSteps[scriptIndex]);
        scriptIndex += 1;
      }
    }
    while (scriptIndex < scriptSteps.length) {
      base.push(scriptSteps[scriptIndex]);
      scriptIndex += 1;
    }
  }

  if (!paradigmGroups.length) return base;
  if (!base.length) return paradigmGroups.flatMap((group) => [...group]);

  // Insert each 2- or 3-question paradigm group atomically (never split or truncated mid-group).
  const groupStride = Math.max(1, Math.ceil(base.length / (paradigmGroups.length + 1)));
  const mixed: ReviewStep[] = [];
  let groupIdx = 0;
  for (let i = 0; i < base.length; i += 1) {
    mixed.push(base[i]);
    if ((i + 1) % groupStride === 0 && groupIdx < paradigmGroups.length) {
      mixed.push(...paradigmGroups[groupIdx]);
      groupIdx += 1;
    }
  }
  while (groupIdx < paradigmGroups.length) {
    mixed.push(...paradigmGroups[groupIdx]);
    groupIdx += 1;
  }
  return mixed;
}

export interface MixedReviewBatchInput {
  mode: ReviewSessionMode;
  silentMode: boolean;
  writingMuted: boolean;
  scriptMode?: ScriptDisplayMode;
  wordDue: number;
  scriptDue: number;
  paradigmDue?: number;
  wordCards: readonly DueReviewCard[];
  scriptCards: readonly DueScriptReviewCard[];
  paradigmItems?: readonly DueParadigmHydratedItem[];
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
  paradigmCount: number;
} {
  const paradigmDue = input.paradigmDue ?? 0;
  const planned =
    input.planned ?? resolvePlannedReviewCounts(input.wordDue, input.scriptDue, paradigmDue);
  const allowScript = input.mode === "due" && planned.scriptCount > 0;
  const allowParadigm = input.mode === "due" && planned.paradigmCount > 0;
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

  const selectedParadigms = allowParadigm
    ? (input.paradigmItems ?? []).slice(0, planned.paradigmCount)
    : [];
  const scriptMode: ScriptDisplayMode = input.scriptMode ?? "dual";
  const paradigmGroups: ParadigmReviewQuestionStep[][] = selectedParadigms
    .map((item) => {
      const chosenForms = selectFormsForSrsTurn(item.entry.forms, item.formProgress);
      const questions = buildParadigmSrsQuestions({
        entry: item.entry,
        selectedForms: chosenForms,
        categoryDistractorForms: item.categoryDistractorForms,
        siblingEntry: item.siblingEntry,
        silentMode: input.silentMode,
        scriptMode,
      });
      const siblingContext: ParadigmSiblingContext | undefined =
        item.siblingEntry && item.siblingEntry.paradigm.tense
          ? {
              siblingTense: item.siblingEntry.paradigm.tense,
              siblingForms: item.siblingEntry.forms,
            }
          : undefined;
      return questions.map((question, idx): ParadigmReviewQuestionStep => ({
        type: "paradigm_review",
        stepKey: question.stepKey,
        paradigmId: item.entry.paradigm.id,
        entry: item.entry,
        question,
        siblingContext,
        groupIndex: idx,
        groupSize: questions.length,
        isLastInGroup: idx === questions.length - 1,
        repetitions: item.card.repetitions,
        skillPillar: question.skill === "production" ? "grammar_roots" : "vocabulary",
        options: [],
      }));
    })
    .filter((group) => group.length > 0);

  return {
    steps: interleaveReviewSteps(wordSteps, scriptSteps, paradigmGroups),
    planned,
    wordCount: wordSteps.length,
    scriptCount: scriptSteps.length,
    paradigmCount: paradigmGroups.length,
  };
}

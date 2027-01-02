import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../core/db/repositories/ParadigmRepository";
import type { ScriptDisplayMode } from "../../../core/preferences/userPreferencesModel";
import { cleanLatinDisplay, getTypingDisplay } from "../../../engine/suraytLinguistics";
import type { AnswerDetail, AnswerNote } from "../../quiz/model/quizFeedbackSolution";
import { buildErrorContrastRuleNl } from "./paradigmGrammarCards";
import {
  cleanParadigmTranslationNl,
  formatParadigmFormDetailNl,
  formatParadigmPersonFullNl,
} from "./paradigmModel";
import type { ParadigmStepFeedback } from "./paradigmPracticeMachine";

export interface ParadigmFeedbackCopy {
  /** Remark with a right answer. */
  note: AnswerNote | null;
  /** The right form after a wrong answer. */
  solution: AnswerDetail | null;
  /** Why the answer was wrong; never repeats the form that `solution` shows. */
  hintNl: string | null;
}

/** Explains an answer to a paradigm question, the same in a lesson and in a review. */
export function buildParadigmFeedbackCopy(
  { isCorrect, verdict, matchedOtherForm, matchedOtherTense }: ParadigmStepFeedback,
  target: ParadigmFormEntry,
  entry: ParadigmEntry,
  scriptMode: ScriptDisplayMode
): ParadigmFeedbackCopy {
  if (isCorrect) {
    const note: AnswerNote | null =
      verdict === "almost"
        ? {
            verdictNl: "Bijna exact!",
            detailNl: `Officiële spelling: ${getTypingDisplay(target.suraytLat)}`,
          }
        : null;
    return { note, solution: null, hintNl: null };
  }

  const solution: AnswerDetail = {
    serto: target.suraytSerto,
    latin: cleanLatinDisplay(target.suraytLat),
    mode: scriptMode === "latin_only" ? "latin_only" : "dual",
  };
  const { tense } = entry.paradigm;
  if (matchedOtherForm && matchedOtherTense && tense && matchedOtherTense !== tense) {
    const given = describeWithTense(matchedOtherForm, matchedOtherTense);
    return {
      note: null,
      solution,
      hintNl: `Dat is ${given}. Gevraagd: ${describeWithTense(target, tense)}.`,
    };
  }
  const rule = buildErrorContrastRuleNl(target, entry);
  if (!matchedOtherForm) return { note: null, solution, hintNl: rule };
  const given = `${formatParadigmPersonFullNl(matchedOtherForm.person)} (${cleanLatinDisplay(matchedOtherForm.suraytLat)})`;
  const asked = formatParadigmPersonFullNl(target.person);
  return { note: null, solution, hintNl: `Dat is ${given}. Gevraagd: ${asked}. ${rule}` };
}

function describeWithTense(form: ParadigmFormEntry, tense: string): string {
  const tenseNl = tense === "past" ? "verleden tijd" : "tegenwoordige tijd";
  const details = [formatParadigmFormDetailNl(form.person), tenseNl].filter(Boolean).join(", ");
  return `${cleanParadigmTranslationNl(form.translationNl)} (${details})`;
}

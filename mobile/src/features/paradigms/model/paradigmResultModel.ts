import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../core/db/repositories/ParadigmRepository";
import { localDayNumber } from "../../../core/progress/celebrationModel";
import type { ParadigmFormProgressRow } from "../../../db/schema";
import { resolveFormLabelNl } from "./paradigmGrammarBeats";

export interface ParadigmResultForm {
  form: ParadigmFormEntry;
  labelNl: string;
  isKnown: boolean;
}

export interface ParadigmResult {
  forms: ParadigmResultForm[];
  /** Forms that were right the last time they were asked. */
  knownCount: number;
  /** The same count before this lesson. */
  previousKnownCount: number;
}

/** Puts the first tries of this lesson on top of what was stored before it. */
export function buildParadigmResult(
  entry: ParadigmEntry,
  firstTryByPerson: Readonly<Record<string, boolean>>,
  previousRows: readonly ParadigmFormProgressRow[]
): ParadigmResult {
  const knownBefore = new Set(
    previousRows.filter((row) => row.lastIsCorrect === 1).map((row) => row.person)
  );
  const forms = entry.forms.map((form) => ({
    form,
    labelNl: resolveFormLabelNl(entry, form.person),
    isKnown: firstTryByPerson[form.person] ?? knownBefore.has(form.person),
  }));
  return {
    forms,
    knownCount: forms.filter((item) => item.isKnown).length,
    previousKnownCount: entry.forms.filter((form) => knownBefore.has(form.person)).length,
  };
}

/** "Komt morgen terug in Oefenen", counted in local calendar days. */
export function formatNextReviewNl(nextReviewAt: number, nowMs: number): string {
  const days = localDayNumber(new Date(nextReviewAt)) - localDayNumber(new Date(nowMs));
  const when = days <= 0 ? "vandaag" : days === 1 ? "morgen" : `over ${days} dagen`;
  return `Komt ${when} terug in Oefenen`;
}

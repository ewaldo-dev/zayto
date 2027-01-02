import type { ParadigmFormEntry } from "../../../core/db/repositories/ParadigmRepository";

export interface ParadigmWriteRoute {
  pathname: "/dictionary/write";
  params: { wordId: string } | { paradigmId: string; person: string };
}

/**
 * Builds the /dictionary/write route for a paradigm form: uses the linked word card
 * when available, or opens standalone form writing (no SRS card) via paradigmId + person.
 */
export function buildParadigmWriteRoute(form: ParadigmFormEntry): ParadigmWriteRoute {
  if (form.wordId) {
    return { pathname: "/dictionary/write", params: { wordId: form.wordId } };
  }
  return {
    pathname: "/dictionary/write",
    params: { paradigmId: form.paradigmId, person: form.person },
  };
}

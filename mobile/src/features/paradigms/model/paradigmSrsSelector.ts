import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../core/db/repositories/ParadigmRepository";
import type { ScriptDisplayMode } from "../../../core/preferences/userPreferencesModel";
import type { ParadigmFormProgressRow } from "../../../db/schema";
import type { ParadigmQuestionSkill } from "./paradigmGradingModel";
import {
  buildParadigmRecognitionOptions,
  type ParadigmQuestionStep,
  type ParadigmQuestionType,
  pickExtraDistractorTiles,
  pickProductionQuestionType,
} from "./paradigmLessonBuilder";

export interface BuildParadigmSrsQuestionsInput {
  entry: ParadigmEntry;
  selectedForms: readonly ParadigmFormEntry[];
  categoryDistractorForms: readonly ParadigmFormEntry[];
  /** Active sibling tense (present/past) for cross-tense interleaving, if learned. */
  siblingEntry: ParadigmEntry | null;
  silentMode: boolean;
  scriptMode: ScriptDisplayMode;
}

/**
 * Selects which forms to test in one SRS turn:
 * - 2-form paradigms: both forms (no rotation).
 * - 3-form paradigms: all 3 forms ordered by missed-first then oldest.
 * - >= 4-form paradigms: 3 rotating forms prioritizing `lastIsCorrect === 0`, then oldest/never practiced.
 */
export function selectFormsForSrsTurn(
  forms: readonly ParadigmFormEntry[],
  progressRows: readonly ParadigmFormProgressRow[]
): ParadigmFormEntry[] {
  if (forms.length <= 2) {
    return [...forms];
  }

  const progressByPerson = new Map(progressRows.map((r) => [r.person, r]));
  const ranked = [...forms].sort((a, b) => {
    const pa = progressByPerson.get(a.person);
    const pb = progressByPerson.get(b.person);
    const aMissed = pa?.lastIsCorrect === 0 ? 0 : 1;
    const bMissed = pb?.lastIsCorrect === 0 ? 0 : 1;
    if (aMissed !== bMissed) return aMissed - bMissed;

    const aTime = pa?.lastPracticedAt ?? 0;
    const bTime = pb?.lastPracticedAt ?? 0;
    if (aTime !== bTime) return aTime - bTime;

    return a.orderIndex - b.orderIndex;
  });

  return ranked.slice(0, Math.min(3, ranked.length));
}

/**
 * Builds the 2 (for 2-form paradigms) or 3 (for >= 3-form paradigms) SRS questions for one
 * paradigm turn. Cheat sheets are always disabled in SRS (`allowCheatSheet: false`).
 */
export function buildParadigmSrsQuestions(
  input: BuildParadigmSrsQuestionsInput
): ParadigmQuestionStep[] {
  const { entry, selectedForms, categoryDistractorForms, siblingEntry, silentMode, scriptMode } =
    input;
  const siblingForms = siblingEntry?.forms ?? [];
  let tileToggle = true;

  return selectedForms.map((form, idx) => {
    // 2 forms: [recognition, production]; 3 forms: [recognition, recognition, production] or [rec, prod, prod]
    const skill: ParadigmQuestionSkill =
      selectedForms.length <= 2
        ? idx === 0
          ? "recognition"
          : "production"
        : idx === 0
          ? "recognition"
          : idx === 1
            ? "production"
            : form.audioUrl && !silentMode
              ? "recognition"
              : "production";

    if (skill === "recognition") {
      const canAudio = !silentMode && Boolean(form.audioUrl || form.audioAltUrl);
      const questionType: ParadigmQuestionType = canAudio ? "audio_recognize" : "surayt_to_nl";
      return {
        kind: "question",
        stepKey: `srs_par_${entry.paradigm.id}_${idx}_${form.person}`,
        clusterIndex: 0,
        questionType,
        skill: "recognition",
        isMixedCheck: true,
        allowCheatSheet: false,
        targetForm: form,
        options: buildParadigmRecognitionOptions(
          form,
          entry.forms,
          categoryDistractorForms,
          siblingForms
        ),
      };
    }

    const questionType = pickProductionQuestionType(form, scriptMode, tileToggle);
    tileToggle = !tileToggle;
    return {
      kind: "question",
      stepKey: `srs_par_${entry.paradigm.id}_${idx}_${form.person}`,
      clusterIndex: 0,
      questionType,
      skill: "production",
      isMixedCheck: true,
      allowCheatSheet: false,
      targetForm: form,
      options: [],
      extraDistractorTiles:
        questionType === "serto_tile_build"
          ? pickExtraDistractorTiles(form, entry.forms)
          : undefined,
    };
  });
}

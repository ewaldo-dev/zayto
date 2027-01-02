import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../core/db/repositories/ParadigmRepository";
import type {
  LearningGoal,
  ScriptDisplayMode,
} from "../../../core/preferences/userPreferencesModel";
import type { ParadigmFormProgressRow } from "../../../db/schema";
import type { ParadigmQuestionSkill } from "./paradigmGradingModel";
import { buildParadigmRecognitionOptions, pickExtraDistractorTiles } from "./paradigmDistractors";
import {
  type ParadigmQuestionStep,
  type ParadigmQuestionType,
  pickProductionQuestionType,
} from "./paradigmLessonBuilder";

export interface BuildParadigmSrsQuestionsInput {
  entry: ParadigmEntry;
  selectedForms: readonly ParadigmFormEntry[];
  formProgress: readonly ParadigmFormProgressRow[];
  /** Of the card: rotates which form is recognised instead of produced. */
  repetitions: number;
  categoryDistractorForms: readonly ParadigmFormEntry[];
  /** Active sibling tense (present/past) for cross-tense interleaving, if learned. */
  siblingEntry: ParadigmEntry | null;
  silentMode: boolean;
  scriptMode: ScriptDisplayMode;
  /** To read and write only: every readable form is built in Serto. */
  goal?: LearningGoal;
  rng?: () => number;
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
 * One form is recognised and comes first, the rest is produced. A missed form is always produced,
 * the harder skill, so the recognised form rotates over the others.
 */
function orderByRole(
  forms: readonly ParadigmFormEntry[],
  formProgress: readonly ParadigmFormProgressRow[],
  repetitions: number
): ParadigmFormEntry[] {
  const missed = new Set(
    formProgress.filter((row) => row.lastIsCorrect === 0).map((row) => row.person)
  );
  const known = forms.filter((form) => !missed.has(form.person));
  const candidates = known.length > 0 ? known : forms;
  const recognised = candidates[repetitions % candidates.length];
  return [recognised, ...forms.filter((form) => form !== recognised)];
}

/**
 * Builds the 2 (for 2-form paradigms) or 3 (for >= 3-form paradigms) SRS questions for one
 * paradigm turn. Cheat sheets are always disabled in SRS (`allowCheatSheet: false`).
 */
export function buildParadigmSrsQuestions(
  input: BuildParadigmSrsQuestionsInput
): ParadigmQuestionStep[] {
  const { entry, categoryDistractorForms, siblingEntry, silentMode, scriptMode, rng } = input;
  if (input.selectedForms.length === 0) return [];
  const forms = orderByRole(input.selectedForms, input.formProgress, input.repetitions);
  let tileToggle = true;

  return forms.map((form, idx) => {
    const skill: ParadigmQuestionSkill = idx === 0 ? "recognition" : "production";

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
          siblingEntry?.forms,
          rng
        ),
      };
    }

    const questionType = pickProductionQuestionType(
      form,
      scriptMode,
      input.goal === "read_write" || tileToggle
    );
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
          ? pickExtraDistractorTiles(form, entry.forms, rng)
          : undefined,
    };
  });
}

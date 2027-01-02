import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../core/db/repositories/ParadigmRepository";
import type { ScriptDisplayMode } from "../../../core/preferences/userPreferencesModel";
import type { SentenceRow } from "../../../db/schema";
import { buildSertoTileChunks, splitSertoGraphemes } from "../../../engine/suraytLinguistics";
import type { QuizOptionItem } from "../../quiz/components/QuizOptionList";
import {
  cleanParadigmTranslationNl,
  formatParadigmFormDetailNl,
  formatParadigmPersonFullNl,
  resolveMissingPersons,
} from "./paradigmModel";
import {
  matchParadigmExampleSentences,
  pickSeriesExample,
} from "./paradigmSentenceMatcher";
import type { ParadigmQuestionSkill } from "./paradigmGradingModel";
import { buildParadigmGrammarBeats, type GrammarBeat } from "./paradigmGrammarBeats";

export type ParadigmQuestionType =
  | "surayt_to_nl"
  | "audio_recognize"
  | "serto_tile_build"
  | "latin_type";

export interface ParadigmCluster {
  labelNl: string;
  forms: ParadigmFormEntry[];
}

export interface ParadigmQuestionStep {
  kind: "question";
  stepKey: string;
  clusterIndex: number;
  questionType: ParadigmQuestionType;
  skill: ParadigmQuestionSkill;
  isMixedCheck: boolean;
  allowCheatSheet: boolean;
  isRetry?: boolean;
  targetForm: ParadigmFormEntry;
  options: QuizOptionItem[];
  extraDistractorTiles?: string[];
}

export interface ParadigmSpeakStep {
  kind: "speak";
  stepKey: string;
  targetForm: ParadigmFormEntry;
  silentOptions: QuizOptionItem[];
}

/** Opens a series: shows, letter by letter, how each form of that series is made. */
export interface ParadigmGrammarStep {
  kind: "grammar";
  stepKey: string;
  clusterLabelNl: string;
  /** The idea behind the pattern, only in the first series. */
  introNl: string | null;
  beats: GrammarBeat[];
}

/** Lets the learner hear a form of the series in a recorded sentence. */
export interface ParadigmSentenceStep {
  kind: "sentence";
  stepKey: string;
  sentence: SentenceRow;
  matchedForms: ParadigmFormEntry[];
}

export type ParadigmLessonStep =
  | ParadigmGrammarStep
  | ParadigmSentenceStep
  | ParadigmSpeakStep
  | ParadigmQuestionStep;

export interface ParadigmLessonPlan {
  entry: ParadigmEntry;
  steps: ParadigmLessonStep[];
}

export interface BuildParadigmLessonInput {
  entry: ParadigmEntry;
  categoryDistractorForms: readonly ParadigmFormEntry[];
  candidateSentences: readonly SentenceRow[];
  silentMode: boolean;
  scriptMode: ScriptDisplayMode;
  writingMuted: boolean;
}

const SINGULAR_FIRST_SECOND = new Set(["1sg", "1sg_m", "1sg_f", "2sg", "2sg_m", "2sg_f"]);
const SINGULAR_THIRD = new Set(["3sg", "3sg_m", "3sg_f"]);
const PLURAL_PERSONS = new Set(["1pl", "2pl", "3pl"]);

/**
 * Splits paradigm forms into grammatical clusters of 2-4 forms, preserving canonical order,
 * never splitting gendered minimal pairs, and never mixing singular with plural.
 */
export function splitParadigmIntoClusters(forms: readonly ParadigmFormEntry[]): ParadigmCluster[] {
  const n = forms.length;
  if (n <= 4) {
    return [{ labelNl: "Alle vormen", forms: [...forms] }];
  }

  const firstSecond = forms.filter((f) => SINGULAR_FIRST_SECOND.has(f.person));
  const third = forms.filter((f) => SINGULAR_THIRD.has(f.person));
  const plural = forms.filter((f) => PLURAL_PERSONS.has(f.person));
  const allAccounted = firstSecond.length + third.length + plural.length === n;

  if (allAccounted && plural.length >= 2) {
    const singular = [...firstSecond, ...third];
    if (singular.length <= 4) {
      return [
        { labelNl: "Enkelvoud", forms: singular },
        { labelNl: "Meervoud", forms: plural },
      ];
    }
    if (firstSecond.length >= 2 && firstSecond.length <= 4 && third.length >= 2) {
      return [
        { labelNl: "Enkelvoud: ik en jij", forms: firstSecond },
        { labelNl: "Enkelvoud: hij en zij", forms: third },
        { labelNl: "Meervoud", forms: plural },
      ];
    }
  }

  // Deterministic fallback for 5-form or >= 10-form paradigms (2-4 forms/chunk, no 1-form orphan).
  const chunks: ParadigmCluster[] = [];
  let i = 0;
  let remaining = n;
  while (remaining > 0) {
    let size: number;
    if (remaining <= 4) {
      size = remaining;
    } else if (remaining === 5) {
      size = 3;
    } else if (remaining === 6) {
      size = 3;
    } else {
      size = 4;
    }
    chunks.push({
      labelNl: `Deel ${chunks.length + 1}`,
      forms: forms.slice(i, i + size),
    });
    i += size;
    remaining -= size;
  }
  return chunks;
}

/**
 * Builds 4 distinct recognition options for a paradigm form: prioritizes forms from the same
 * paradigm, and supplements with same-category forms for 2- and 3-form paradigms.
 */
export function buildParadigmRecognitionOptions(
  target: ParadigmFormEntry,
  paradigmForms: readonly ParadigmFormEntry[],
  categoryDistractorForms: readonly ParadigmFormEntry[],
  extraSiblingForms: readonly ParadigmFormEntry[] = []
): QuizOptionItem[] {
  const options: QuizOptionItem[] = [
    {
      id: `${target.paradigmId}_${target.person}`,
      wordId: target.wordId ?? undefined,
      labelPrimary: cleanParadigmTranslationNl(target.translationNl),
      labelSecondary: formatParadigmFormDetailNl(target.person),
      isCorrect: true,
    },
  ];
  const seenLabels = new Set<string>([target.translationNl.trim().toLowerCase()]);

  const tryAdd = (form: ParadigmFormEntry) => {
    if (options.length >= 4) return;
    const key = form.translationNl.trim().toLowerCase();
    if (!key || seenLabels.has(key)) return;
    seenLabels.add(key);
    options.push({
      id: `${form.paradigmId}_${form.person}`,
      wordId: form.wordId ?? undefined,
      labelPrimary: cleanParadigmTranslationNl(form.translationNl),
      labelSecondary: formatParadigmFormDetailNl(form.person),
      isCorrect: false,
    });
  };

  // Optional 1 cross-tense distractor first when supplied (SRS interleaving)
  for (const sibling of extraSiblingForms) {
    if (options.length >= 2) break;
    if (sibling.suraytLat.trim().toLowerCase() === target.suraytLat.trim().toLowerCase()) continue;
    tryAdd(sibling);
  }

  for (const form of paradigmForms) {
    if (form.person === target.person) continue;
    tryAdd(form);
  }

  for (const catForm of categoryDistractorForms) {
    if (catForm.paradigmId === target.paradigmId) continue;
    tryAdd(catForm);
  }

  // Deterministic spread so the correct option isn't always first
  const shift = (target.orderIndex + options.length) % options.length;
  return [...options.slice(shift), ...options.slice(0, shift)];
}

export function pickProductionQuestionType(
  form: ParadigmFormEntry,
  scriptMode: ScriptDisplayMode,
  preferTiles: boolean
): "serto_tile_build" | "latin_type" {
  if (scriptMode === "latin_only") return "latin_type";
  const graphemes = splitSertoGraphemes(form.suraytSerto);
  const canUseTiles = graphemes.length >= 2 && graphemes.length <= 10;
  return preferTiles && canUseTiles ? "serto_tile_build" : "latin_type";
}

export function pickExtraDistractorTiles(
  target: ParadigmFormEntry,
  paradigmForms: readonly ParadigmFormEntry[]
): string[] {
  const targetChunks = new Set(buildSertoTileChunks(target.suraytSerto).map((c) => c.raw));
  const extras: string[] = [];
  for (const form of paradigmForms) {
    if (form.person === target.person) continue;
    for (const chunk of buildSertoTileChunks(form.suraytSerto)) {
      if (!targetChunks.has(chunk.raw) && !extras.includes(chunk.raw)) {
        extras.push(chunk.raw);
        if (extras.length >= 2) return extras;
      }
    }
  }
  return extras;
}

/**
 * Builds a complete, compact paradigm lesson plan for any complete paradigm.
 * Returns `null` for incomplete paradigms so learners never practice partial tables.
 */
export function buildParadigmLessonSteps(
  input: BuildParadigmLessonInput
): ParadigmLessonPlan | null {
  const { entry, categoryDistractorForms, candidateSentences, silentMode, scriptMode } = input;
  if (entry.forms.length < 2 || resolveMissingPersons(entry).length > 0) {
    return null;
  }

  const { examples } = matchParadigmExampleSentences(entry, [...candidateSentences]);
  const usedSentenceIds = new Set<string>();
  const clusters = splitParadigmIntoClusters(entry.forms);
  const steps: ParadigmLessonStep[] = [];
  let tileToggle = true;

  const makeQuestion = (
    stepKey: string,
    clusterIndex: number,
    form: ParadigmFormEntry,
    skill: ParadigmQuestionSkill,
    isMixedCheck: boolean
  ): ParadigmQuestionStep => {
    if (skill === "recognition") {
      const canAudio = !silentMode && Boolean(form.audioUrl || form.audioAltUrl);
      const questionType: ParadigmQuestionType = canAudio ? "audio_recognize" : "surayt_to_nl";
      return {
        kind: "question",
        stepKey,
        clusterIndex,
        questionType,
        skill,
        isMixedCheck,
        allowCheatSheet: !isMixedCheck,
        targetForm: form,
        options: buildParadigmRecognitionOptions(form, entry.forms, categoryDistractorForms),
      };
    }

    const questionType = pickProductionQuestionType(form, scriptMode, tileToggle);
    tileToggle = !tileToggle;
    return {
      kind: "question",
      stepKey,
      clusterIndex,
      questionType,
      skill,
      isMixedCheck,
      allowCheatSheet: !isMixedCheck,
      targetForm: form,
      options: [],
      extraDistractorTiles:
        questionType === "serto_tile_build"
          ? pickExtraDistractorTiles(form, entry.forms)
          : undefined,
    };
  };

  clusters.forEach((cluster, clusterIndex) => {
    const { introNl, beats } = buildParadigmGrammarBeats(entry, cluster.forms);
    steps.push({
      kind: "grammar",
      stepKey: `grammar_${clusterIndex}`,
      clusterLabelNl: cluster.labelNl,
      introNl: clusterIndex === 0 ? introNl : null,
      beats,
    });

    // Every series repeats the same rhythm: see, hear in a sentence, say aloud, practice.
    // Silent mode skips hearing and speaking.
    const example = silentMode ? null : pickSeriesExample(examples, cluster.forms, usedSentenceIds);
    if (example) {
      usedSentenceIds.add(example.sentence.id);
      steps.push({ kind: "sentence", stepKey: `sentence_${clusterIndex}`, ...example });
    }

    // A form with native audio goes first, so the learner can compare A/B where possible.
    // Without one, the learner says the form that just sounded in the sentence.
    if (!silentMode && cluster.forms.length > 0) {
      const speakTarget =
        cluster.forms.find((f) => f.audioUrl || f.audioAltUrl) ??
        example?.matchedForms[0] ??
        cluster.forms[0];
      steps.push({
        kind: "speak",
        stepKey: `speak_${entry.paradigm.id}_${speakTarget.person}`,
        targetForm: speakTarget,
        silentOptions: buildParadigmRecognitionOptions(
          speakTarget,
          entry.forms,
          categoryDistractorForms
        ),
      });
    }

    // 2-form paradigms (animals): 1 recognition (4 options) + 2 productions (both forms produced)
    if (entry.forms.length === 2 && clusters.length === 1) {
      steps.push(makeQuestion("q_0_rec", 0, cluster.forms[0], "recognition", false));
      steps.push(makeQuestion("q_0_prod_1", 0, cluster.forms[1], "production", false));
      steps.push(makeQuestion("q_0_prod_0", 0, cluster.forms[0], "production", false));
      return;
    }

    // Guarantee 100% form coverage: every form in the cluster is tested at least once.
    const recognitionCount = Math.max(1, Math.floor(cluster.forms.length / 2));
    cluster.forms.forEach((form, idx) => {
      const skill: ParadigmQuestionSkill = idx < recognitionCount ? "recognition" : "production";
      steps.push(makeQuestion(`q_${clusterIndex}_${idx}_${form.person}`, clusterIndex, form, skill, false));
    });
  });

  // Compact 2-question mixed closing check when >= 2 clusters exist (1 recognition + 1 production)
  if (clusters.length >= 2) {
    const firstCluster = clusters[0];
    const lastCluster = clusters[clusters.length - 1];
    const recForm = lastCluster.forms[0];
    const prodForm = firstCluster.forms[firstCluster.forms.length - 1];
    steps.push(makeQuestion(`mix_rec_${recForm.person}`, clusters.length - 1, recForm, "recognition", true));
    steps.push(makeQuestion(`mix_prod_${prodForm.person}`, 0, prodForm, "production", true));
  }

  return {
    entry,
    steps,
  };
}

export function formatParadigmWrongFeedbackNl(
  verdict: "wrong_person" | "wrong_spelling",
  target: ParadigmFormEntry,
  matchedOther: ParadigmFormEntry | null,
  matchedOtherTense: "present" | "past" | null,
  targetTense: "present" | "past" | null
): string {
  const targetLabel = formatParadigmPersonFullNl(target.person);
  if (verdict === "wrong_person" && matchedOther) {
    const otherLabel = formatParadigmPersonFullNl(matchedOther.person);
    if (matchedOtherTense && targetTense && matchedOtherTense !== targetTense) {
      const otherTenseNl = matchedOtherTense === "past" ? "verleden tijd" : "tegenwoordige tijd";
      const targetTenseNl = targetTense === "past" ? "verleden tijd" : "tegenwoordige tijd";
      const describe = (form: ParadigmFormEntry, tenseNl: string) => {
        const details = [formatParadigmFormDetailNl(form.person), tenseNl].filter(Boolean);
        return `${cleanParadigmTranslationNl(form.translationNl)} (${details.join(", ")})`;
      };
      return `Dat is ${describe(matchedOther, otherTenseNl)}. Gevraagd: ${describe(target, targetTenseNl)}.`;
    }
    return `Dat is ${otherLabel} (${matchedOther.suraytLat}). Gevraagd: ${targetLabel} (${target.suraytLat}).`;
  }
  return `Juiste vorm voor ${targetLabel}: ${target.suraytLat}.`;
}

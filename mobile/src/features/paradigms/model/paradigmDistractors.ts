import type {
  ParadigmEntry,
  ParadigmFormEntry,
} from "../../../core/db/repositories/ParadigmRepository";
import { shuffle } from "../../../core/utils/arrayUtils";
import { buildSertoTileChunks, splitSertoGraphemes } from "../../../engine/suraytLinguistics";
import type { QuizOptionItem } from "../../quiz/components/QuizOptionList";
import { cleanParadigmTranslationNl, formatParadigmFormDetailNl } from "./paradigmModel";
import { normalizeParadigmTypingInput } from "./paradigmTypingEvaluator";

const OPTION_COUNT = 4;
const EXTRA_TILE_COUNT = 2;
const MAX_LETTERS_FOR_SINGLE_TILES = 4;

/** The forms of all other paradigms of the same kind, to draw wrong options from. */
export function collectCategoryForms(
  { paradigm }: ParadigmEntry,
  allEntries: readonly ParadigmEntry[]
): ParadigmFormEntry[] {
  return allEntries
    .filter((other) => other.paradigm.kind === paradigm.kind && other.paradigm.id !== paradigm.id)
    .flatMap((other) => other.forms);
}

function toOption(form: ParadigmFormEntry, isCorrect: boolean): QuizOptionItem {
  return {
    id: `${form.paradigmId}_${form.person}`,
    wordId: form.wordId ?? undefined,
    labelPrimary: cleanParadigmTranslationNl(form.translationNl),
    labelSecondary: formatParadigmFormDetailNl(form.person),
    isCorrect,
  };
}

/**
 * Builds the recognition options for a form in random order: at most one form of the sibling
 * tense, then other forms of the same paradigm, and same-category forms only to fill up small
 * paradigms. No two options share a translation or a Surayt form, as both could be right.
 */
export function buildParadigmRecognitionOptions(
  target: ParadigmFormEntry,
  paradigmForms: readonly ParadigmFormEntry[],
  categoryDistractorForms: readonly ParadigmFormEntry[],
  siblingForms: readonly ParadigmFormEntry[] = [],
  rng: () => number = Math.random
): QuizOptionItem[] {
  const translationKey = (form: ParadigmFormEntry) => form.translationNl.trim().toLowerCase();
  const formKey = (form: ParadigmFormEntry) => normalizeParadigmTypingInput(form.suraytLat);
  const options = [toOption(target, true)];
  const seenTranslations = new Set([translationKey(target)]);
  const seenForms = new Set([formKey(target)]);

  const addUntil = (maxOptions: number, candidates: readonly ParadigmFormEntry[]) => {
    if (options.length >= maxOptions) return;
    for (const form of shuffle(candidates, rng)) {
      const translation = translationKey(form);
      if (!translation || seenTranslations.has(translation) || seenForms.has(formKey(form))) {
        continue;
      }
      seenTranslations.add(translation);
      seenForms.add(formKey(form));
      options.push(toOption(form, false));
      if (options.length >= maxOptions) return;
    }
  };

  addUntil(2, siblingForms);
  addUntil(OPTION_COUNT, paradigmForms);
  addUntil(OPTION_COUNT, categoryDistractorForms);
  return shuffle(options, rng);
}

/**
 * Picks wrong tiles from the other forms, cut to the size of the real tiles and in the joined
 * shape they have in their own word, so neither size nor shape gives them away.
 */
export function pickExtraDistractorTiles(
  target: ParadigmFormEntry,
  paradigmForms: readonly ParadigmFormEntry[],
  rng: () => number = Math.random
): string[] {
  const isGrouped = splitSertoGraphemes(target.suraytSerto).length > MAX_LETTERS_FOR_SINGLE_TILES;
  const seenRaw = new Set(buildSertoTileChunks(target.suraytSerto).map((chunk) => chunk.raw));
  const extras: string[] = [];
  for (const form of shuffle(paradigmForms, rng)) {
    if (form.person === target.person) continue;
    for (const { raw, display } of shuffle(
      buildSertoTileChunks(form.suraytSerto, isGrouped),
      rng
    )) {
      if (seenRaw.has(raw) || (isGrouped && splitSertoGraphemes(raw).length < 2)) continue;
      seenRaw.add(raw);
      extras.push(display);
      if (extras.length >= EXTRA_TILE_COUNT) return extras;
    }
  }
  return extras;
}

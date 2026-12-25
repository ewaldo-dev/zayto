import { AlphabetLetterItem, AlphabetVowelItem } from "../../../core/db/repositories";
import { SertoContextualForm } from "../../../engine/suraytLinguistics";
import {
  buildLetterTarget,
  formatContextualLetterDisplay,
  normalizeContextualFormForCodePoint,
} from "../../writing/engine/writingTargetBuilder";
import { WritingStage } from "../../writing/model/writingTypes";
import { buildLetterJoiningForms } from "../model/letterJoiningModel";
import { getDutchLetterName } from "./scriptLetterMeta";

export type AlphabetQuestionType =
  | "audio_to_serto"
  | "serto_to_latin"
  | "latin_to_serto"
  | "joining_to_letter"
  | "vowel_to_sound"
  | "write_letter";

const SYRIAC_COMBINING_MARK_RE = /^[\u0730-\u074A]+$/;

/**
 * Renders standalone Syriac combining Zow'e vowel marks on a visible Beṯ carrier (ܒ)
 * so Android never displays an ugly Unicode dotted circle (◌).
 */
const VOWEL_QUIZ_LABEL_BY_ID: Record<string, string> = {
  vowel_classic_01: "a",
  vowel_classic_02: "o",
  vowel_classic_03: "e",
  vowel_classic_04: "i",
  vowel_classic_05: "oe",
  vowel_surayt_06: "a",
  vowel_surayt_07: "o",
  vowel_surayt_08: "e",
  vowel_surayt_09: "korte a",
  vowel_surayt_10: "korte e",
  vowel_letter_11: "i",
  vowel_letter_12: "oe",
};

export function formatVowelQuizLabel(vowel: AlphabetVowelItem): string {
  const mapped = VOWEL_QUIZ_LABEL_BY_ID[vowel.id];
  if (mapped) return mapped;
  const raw = vowel.latinValue.trim();
  if (/kort\s*\/a\//i.test(raw)) return "korte a";
  if (/kort\s*\/e\//i.test(raw) || /schwa/i.test(raw)) return "korte e";
  if (raw.toLowerCase() === "u") return "oe";
  return raw.toLowerCase();
}

export function formatVowelCarrierSerto(symbolSerto: string): string {
  const trimmed = symbolSerto.trim();
  if (!trimmed) return "";
  if (SYRIAC_COMBINING_MARK_RE.test(trimmed)) {
    return `ܒ${trimmed}`;
  }
  return trimmed;
}

export interface AlphabetQuizOption {
  id: string;
  label: string;
  sublabel?: string;
  isSerto: boolean;
}

export interface AlphabetQuizQuestion {
  id: string;
  type: AlphabetQuestionType;
  promptTitleNl: string;
  promptSerto?: string;
  promptSubtitleNl?: string;
  audioUrl?: string | null;
  audioAltUrl?: string | null;
  options: AlphabetQuizOption[];
  correctOptionId: string;
  explanationNl: string;
  writeGlyph?: string;
  writeForm?: SertoContextualForm;
  writeStage?: WritingStage;
}

export type AlphabetQuizFocus = "all" | "letters" | "vowels" | "write";

export interface BuildAlphabetQuizOptions {
  count?: number;
  silentMode?: boolean;
  focus?: AlphabetQuizFocus;
  includeWriting?: boolean;
  rng?: () => number;
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickDistinctDistractors<T>(
  pool: readonly T[],
  excludeKey: string,
  getKey: (item: T) => string,
  count: number,
  rng: () => number
): T[] {
  const seen = new Set<string>([excludeKey]);
  const picked: T[] = [];
  for (const candidate of shuffleWithRng(pool, rng)) {
    const key = getKey(candidate);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    picked.push(candidate);
    if (picked.length >= count) break;
  }
  return picked;
}

export function buildAudioToSertoQuestion(
  target: AlphabetLetterItem,
  allLetters: readonly AlphabetLetterItem[],
  rng: () => number,
  idx: number,
  maxDistractors = 3
): AlphabetQuizQuestion | null {
  // Only ask "which letter do you hear?" for letters with genuine spoken letter-name recordings
  if (!target.audioUrl || target.audioKind !== "letter_name") return null;
  const targetCount = Math.max(1, Math.min(3, maxDistractors));
  const distractors = pickDistinctDistractors(
    allLetters,
    target.sertoIsolated,
    (l) => l.sertoIsolated,
    targetCount,
    rng
  );
  if (distractors.length < targetCount) return null;

  const options = shuffleWithRng(
    [target, ...distractors].map((l) => ({
      id: l.id,
      label: l.sertoIsolated,
      isSerto: true,
    })),
    rng
  );

  const displayName = getDutchLetterName(target.orderSyriac, target.nameLat);

  return {
    id: `aq_audio_${idx}_${target.id}`,
    type: "audio_to_serto",
    promptTitleNl: "Welke Serto-letter hoor je?",
    promptSubtitleNl: "Tik op de luidspreker om opnieuw te luisteren",
    audioUrl: target.audioUrl,
    audioAltUrl: target.audioAltUrl,
    options,
    correctOptionId: target.id,
    explanationNl: `${displayName} (${target.latinChar}) klinkt als "${target.phoneticValue}".`,
  };
}

export function buildSertoToLatinQuestion(
  target: AlphabetLetterItem,
  allLetters: readonly AlphabetLetterItem[],
  rng: () => number,
  idx: number,
  maxDistractors = 3
): AlphabetQuizQuestion | null {
  const targetCount = Math.max(1, Math.min(3, maxDistractors));
  const distractors = pickDistinctDistractors(
    allLetters,
    target.latinChar.toLowerCase(),
    (l) => l.latinChar.toLowerCase(),
    targetCount,
    rng
  );
  if (distractors.length < targetCount) return null;

  const displayName = getDutchLetterName(target.orderSyriac, target.nameLat);
  const options = shuffleWithRng(
    [target, ...distractors].map((l) => ({
      id: l.id,
      label: l.latinChar,
      sublabel: getDutchLetterName(l.orderSyriac, l.nameLat),
      isSerto: false,
    })),
    rng
  );

  return {
    id: `aq_latin_${idx}_${target.id}`,
    type: "serto_to_latin",
    promptTitleNl: "Welke klank hoort bij deze letter?",
    promptSerto: target.sertoIsolated,
    audioUrl: null,
    audioAltUrl: null,
    options,
    correctOptionId: target.id,
    explanationNl:
      target.phoneticValue.trim() === "-"
        ? `${displayName} is een klinkerdrager (neemt de klank van de klinker aan).`
        : `${displayName} wordt geschreven als "${target.latinChar}" (${target.phoneticValue}).`,
  };
}

export function buildLatinToSertoQuestion(
  target: AlphabetLetterItem,
  allLetters: readonly AlphabetLetterItem[],
  rng: () => number,
  idx: number,
  maxDistractors = 3
): AlphabetQuizQuestion | null {
  const targetCount = Math.max(1, Math.min(3, maxDistractors));
  const distractors = pickDistinctDistractors(
    allLetters,
    target.sertoIsolated,
    (l) => l.sertoIsolated,
    targetCount,
    rng
  );
  if (distractors.length < targetCount) return null;

  const options = shuffleWithRng(
    [target, ...distractors].map((l) => ({
      id: l.id,
      label: l.sertoIsolated,
      isSerto: true,
    })),
    rng
  );

  const displayName = getDutchLetterName(target.orderSyriac, target.nameLat);

  return {
    id: `aq_to_serto_${idx}_${target.id}`,
    type: "latin_to_serto",
    promptTitleNl: `Welke Serto-letter is "${displayName}" (${target.latinChar})?`,
    promptSubtitleNl:
      target.phoneticValue.trim() === "-"
        ? "Klinkerdrager (neemt de klank van de klinker aan)"
        : `Klank: ${target.phoneticValue}`,
    audioUrl: target.audioUrl,
    audioAltUrl: target.audioAltUrl,
    options,
    correctOptionId: target.id,
    explanationNl: `${displayName} (${target.latinChar}) schrijf je als ${target.sertoIsolated}.`,
  };
}

export function buildJoiningToLetterQuestion(
  target: AlphabetLetterItem,
  allLetters: readonly AlphabetLetterItem[],
  rng: () => number,
  idx: number
): AlphabetQuizQuestion | null {
  if (!target.sertoIsolated.trim()) return null;

  // Use deterministic ZWJ joining forms (single source of truth matching intro cards,
  // avoiding corrupted scraped Kashida strings such as 'ـܟــܟ' or 'ـܠــܠ').
  const joiningModel = buildLetterJoiningForms(target);
  const candidateCards = joiningModel.cards.filter(
    (c) => c.key !== "isolated" && c.key !== "isolated_initial"
  );
  if (candidateCards.length === 0) return null;

  const chosen = candidateCards[idx % candidateCards.length];
  const formLabel =
    chosen.key === "initial" ? "beginvorm" : chosen.key === "medial" ? "middenvorm" : "eindvorm";

  const distractors = pickDistinctDistractors(
    allLetters,
    target.sertoIsolated,
    (l) => l.sertoIsolated,
    3,
    rng
  );
  if (distractors.length < 3) return null;

  const displayName = getDutchLetterName(target.orderSyriac, target.nameLat);
  const options = shuffleWithRng(
    [target, ...distractors].map((l) => ({
      id: l.id,
      label: l.sertoIsolated,
      sublabel: `${l.latinChar} (${getDutchLetterName(l.orderSyriac, l.nameLat)})`,
      isSerto: true,
    })),
    rng
  );

  return {
    id: `aq_join_${idx}_${target.id}`,
    type: "joining_to_letter",
    promptTitleNl: `Van welke losse letter is dit de ${formLabel}?`,
    promptSerto: chosen.glyphSerto,
    audioUrl: null,
    audioAltUrl: null,
    options,
    correctOptionId: target.id,
    explanationNl: `Dit is de ${formLabel} van ${displayName} (${target.latinChar}).`,
  };
}

export function buildVowelToSoundQuestion(
  target: AlphabetVowelItem,
  allVowels: readonly AlphabetVowelItem[],
  rng: () => number,
  idx: number
): AlphabetQuizQuestion | null {
  if (!target.symbolSerto || !target.latinValue) return null;

  const cleanTargetLabel = formatVowelQuizLabel(target);
  const distractors = pickDistinctDistractors(
    allVowels,
    cleanTargetLabel,
    (v) => formatVowelQuizLabel(v),
    3,
    rng
  );
  if (distractors.length < 3) return null;

  const options = shuffleWithRng(
    [target, ...distractors].map((v) => ({
      id: v.id,
      label: formatVowelQuizLabel(v),
      sublabel: v.nameLat,
      isSerto: false,
    })),
    rng
  );

  return {
    id: `aq_vowel_${idx}_${target.id}`,
    type: "vowel_to_sound",
    promptTitleNl: "Welke klinkerklank hoort bij dit teken?",
    promptSerto: formatVowelCarrierSerto(target.symbolSerto),
    audioUrl: null,
    audioAltUrl: null,
    options,
    correctOptionId: target.id,
    explanationNl: `${target.nameLat} klinkt als "${cleanTargetLabel}". ${target.explanationNl}`,
  };
}

const CONTEXTUAL_FORM_LABEL_NL: Record<SertoContextualForm, string> = {
  isolated: "losse vorm",
  initial: "beginvorm",
  medial: "middenvorm",
  final: "eindvorm",
};

function pickContextualWriteForm(
  target: AlphabetLetterItem,
  slotIndex: number
): SertoContextualForm {
  const baseCp = target.sertoIsolated.trim().codePointAt(0);
  const isRightOnly =
    target.joiningType === "right_only" ||
    (baseCp !== undefined && normalizeContextualFormForCodePoint(baseCp, "initial") === "isolated");
  const pool: readonly SertoContextualForm[] = isRightOnly
    ? ["final", "isolated"]
    : ["initial", "medial", "final"];
  return pool[slotIndex % pool.length];
}

export function buildWriteLetterQuestion(
  target: AlphabetLetterItem,
  idx: number,
  stage: WritingStage = "copy",
  form: SertoContextualForm = "isolated"
): AlphabetQuizQuestion | null {
  const glyph = target.sertoIsolated.trim();
  const baseCp = glyph.codePointAt(0);
  const safeForm = baseCp !== undefined ? normalizeContextualFormForCodePoint(baseCp, form) : form;
  if (!glyph || !buildLetterTarget(glyph, { form: safeForm })) return null;
  const displayName = getDutchLetterName(target.orderSyriac, target.nameLat);
  const isContextual = safeForm !== "isolated";
  const formLabel = CONTEXTUAL_FORM_LABEL_NL[safeForm];
  return {
    id: `aq_write_${idx}_${target.id}_${safeForm}`,
    type: "write_letter",
    promptTitleNl: isContextual
      ? `Schrijf: ${displayName} (${formLabel})`
      : `Schrijf: ${displayName}`,
    promptSerto: formatContextualLetterDisplay(glyph, safeForm),
    promptSubtitleNl: `Klank: ${target.latinChar}`,
    audioUrl: target.audioUrl ?? null,
    audioAltUrl: target.audioAltUrl ?? null,
    options: [],
    correctOptionId: target.id,
    explanationNl: isContextual
      ? `${displayName} (${formLabel}, ${target.latinChar}) geschreven in Serto.`
      : `${displayName} (${target.latinChar}) geschreven in Serto.`,
    writeGlyph: glyph,
    writeForm: safeForm,
    writeStage: stage,
  };
}

export function buildWriteVowelQuestion(
  target: AlphabetVowelItem,
  idx: number,
  stage: WritingStage = "guided"
): AlphabetQuizQuestion | null {
  const carrier = formatVowelCarrierSerto(target.symbolSerto);
  if (!carrier || !buildLetterTarget(carrier)) return null;
  return {
    id: `aq_write_vowel_${idx}_${target.id}`,
    type: "write_letter",
    promptTitleNl: `Schrijf: ${target.nameLat}`,
    promptSerto: carrier,
    promptSubtitleNl: `Klank: ${formatVowelQuizLabel(target)}`,
    audioUrl: target.audioUrl ?? null,
    audioAltUrl: target.audioAltUrl ?? null,
    options: [],
    correctOptionId: target.id,
    explanationNl: `${target.nameLat} klinkt als "${formatVowelQuizLabel(target)}".`,
    writeGlyph: carrier,
    writeForm: "isolated",
    writeStage: stage,
  };
}

/**
 * Generates a balanced, mixed-modality Surayt alphabet practice round.
 * Respects silentMode and optionally mixes in writing prompts (never in placement mode).
 */
export function buildAlphabetQuiz(
  letters: readonly AlphabetLetterItem[],
  vowels: readonly AlphabetVowelItem[],
  options: BuildAlphabetQuizOptions = {}
): AlphabetQuizQuestion[] {
  const {
    count = 10,
    silentMode = false,
    focus = "all",
    includeWriting = false,
    rng = Math.random,
  } = options;
  if (letters.length < 4) return [];

  const shuffledLetters = shuffleWithRng(letters, rng);
  const spokenLetterNames = shuffleWithRng(
    letters.filter((l) => l.audioKind === "letter_name" && Boolean(l.audioUrl)),
    rng
  );
  const preferredSuraytVowels = vowels.filter(
    (v) => v.system === "surayt" && Boolean(v.symbolSerto && v.latinValue)
  );
  const symbolVowels = shuffleWithRng(
    preferredSuraytVowels.length >= 4
      ? preferredSuraytVowels
      : vowels.filter((v) => Boolean(v.symbolSerto && v.latinValue)),
    rng
  );

  if (focus === "write") {
    const stages: WritingStage[] = ["guided", "guided", "copy", "copy", "copy", "freehand"];
    const out: AlphabetQuizQuestion[] = [];
    for (let i = 0; i < shuffledLetters.length && out.length < count; i += 1) {
      const letter = shuffledLetters[i];
      const form: SertoContextualForm =
        out.length < 2 ? "isolated" : pickContextualWriteForm(letter, out.length - 2);
      const q = buildWriteLetterQuestion(
        letter,
        out.length,
        stages[out.length % stages.length],
        form
      );
      if (q) out.push(q);
    }
    return out;
  }

  const questions: AlphabetQuizQuestion[] = [];
  let letterIdx = 0;
  let audioLetterIdx = 0;
  let vowelIdx = 0;

  let pattern: AlphabetQuestionType[];
  if (focus === "vowels" && symbolVowels.length >= 4) {
    pattern = ["vowel_to_sound"];
  } else if (focus === "letters") {
    pattern = silentMode
      ? ["serto_to_latin", "joining_to_letter", "latin_to_serto"]
      : ["audio_to_serto", "serto_to_latin", "joining_to_letter"];
  } else {
    pattern = silentMode
      ? ["serto_to_latin", "joining_to_letter", "serto_to_latin", "vowel_to_sound"]
      : ["audio_to_serto", "serto_to_latin", "joining_to_letter", "vowel_to_sound"];
  }

  const writeSlots =
    includeWriting && count >= 6 ? new Set([3, Math.min(7, count - 1)]) : new Set<number>();

  for (let step = 0; step < count * 3 && questions.length < count; step++) {
    const qIdx = questions.length;
    if (writeSlots.has(qIdx)) {
      let wq: AlphabetQuizQuestion | null = null;
      if (focus === "vowels" && symbolVowels.length > 0) {
        const vowel = symbolVowels[vowelIdx % symbolVowels.length];
        vowelIdx += 1;
        wq = buildWriteVowelQuestion(vowel, qIdx, "guided");
      } else {
        const letter = shuffledLetters[letterIdx % shuffledLetters.length];
        letterIdx += 1;
        const form: SertoContextualForm =
          qIdx === 3 ? "isolated" : pickContextualWriteForm(letter, qIdx);
        wq = buildWriteLetterQuestion(letter, qIdx, qIdx === 3 ? "copy" : "freehand", form);
      }
      if (wq) {
        questions.push(wq);
        continue;
      }
    }

    const desiredType = pattern[step % pattern.length];
    const letter = shuffledLetters[letterIdx % shuffledLetters.length];
    let q: AlphabetQuizQuestion | null = null;

    if (desiredType === "audio_to_serto" && spokenLetterNames.length > 0) {
      const audioLetter = spokenLetterNames[audioLetterIdx % spokenLetterNames.length];
      audioLetterIdx += 1;
      q = buildAudioToSertoQuestion(audioLetter, letters, rng, questions.length);
    } else if (desiredType === "serto_to_latin") {
      letterIdx += 1;
      q = buildSertoToLatinQuestion(letter, letters, rng, questions.length);
    } else if (desiredType === "latin_to_serto") {
      letterIdx += 1;
      q = buildLatinToSertoQuestion(letter, letters, rng, questions.length);
    } else if (desiredType === "joining_to_letter") {
      letterIdx += 1;
      q = buildJoiningToLetterQuestion(letter, letters, rng, questions.length);
    } else if (desiredType === "vowel_to_sound" && symbolVowels.length >= 4) {
      const vowel = symbolVowels[vowelIdx % symbolVowels.length];
      vowelIdx += 1;
      q = buildVowelToSoundQuestion(vowel, symbolVowels, rng, questions.length);
    }

    if (!q) {
      q = buildSertoToLatinQuestion(letter, letters, rng, questions.length);
    }
    if (q) {
      questions.push(q);
    }
  }

  return questions;
}

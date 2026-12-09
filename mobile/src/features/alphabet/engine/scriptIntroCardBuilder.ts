import { AlphabetLetterItem, AlphabetVowelItem } from "../../../core/db/repositories";
import { formatVowelCarrierSerto } from "./alphabetQuiz";
import type { AcrophonicNameParts, ScriptIntroCard } from "./scriptCurriculum";
import {
  CONTRAST_TWIN_BY_ORDER,
  DUTCH_LETTER_NAME_BY_ORDER,
  PHONETIC_MIRROR_BY_ORDER,
  VISUAL_SHAPE_CUE_BY_ORDER,
} from "./scriptLetterMeta";

const VARIANT_ORDERS = new Set([3, 5, 6, 8, 12, 17, 24, 29, 31]);

function buildAcrophonicParts(nameLat: string, latinChar: string): AcrophonicNameParts | null {
  const cleanName = nameLat.trim();
  const cleanSound = latinChar.trim().toLowerCase();
  if (!cleanName || !cleanSound) return null;
  // For variant names like "Bet (zacht: v)", don't force misleading initial-letter highlighting
  if (cleanName.includes("(")) return null;
  const firstChar = Array.from(cleanName)[0];
  if (!firstChar) return null;
  if (firstChar.toLowerCase() === cleanSound[0]) {
    return {
      highlight: firstChar,
      rest: cleanName.slice(firstChar.length),
    };
  }
  return null;
}

function matchesVariantExample(
  letter: AlphabetLetterItem,
  ex: { suraytLat: string; suraytSerto: string }
): boolean {
  if (!VARIANT_ORDERS.has(letter.orderSyriac)) return true;
  const targetChar = letter.latinChar.trim().toLowerCase();
  if (!targetChar) return false;
  const lat = ex.suraytLat.toLowerCase();
  // Hard 'p' (Fe with Qushshaya) must not match soft 'p̄' (p + U+0304 combining macron)
  if (letter.orderSyriac === 24 && targetChar === "p") {
    return /p(?!\u0304)/.test(lat);
  }
  return lat.includes(targetChar);
}

function pickExampleForLetter(letter: AlphabetLetterItem): ScriptIntroCard["exampleWord"] {
  const validExamples = letter.examples.filter((ex) => matchesVariantExample(letter, ex));
  const validBegadkefat = letter.begadkefatExamples.filter((ex) =>
    matchesVariantExample(letter, ex)
  );
  const candidate =
    validExamples.find((ex) => Boolean(ex.audioUrl)) ??
    validBegadkefat.find((ex) => Boolean(ex.audioUrl)) ??
    validExamples[0] ??
    validBegadkefat[0];
  if (!candidate) return undefined;
  return {
    serto: candidate.suraytSerto,
    highlightSerto: candidate.highlightSerto || letter.sertoIsolated || null,
    latin: candidate.suraytLat,
    translationNl: candidate.translationNl,
    audioUrl: candidate.audioUrl,
    audioAltUrl: candidate.audioAltUrl,
  };
}

export interface BuildLetterIntroOptions {
  includeForms?: boolean;
  includeWord?: boolean;
  showFocusReminder?: boolean;
}

/**
 * Builds a single calm Serto letter introduction card with consistent Dutch letter names,
 * selective phonetic cues, optional joining forms (Lesson 4), and example words.
 */
export function buildLetterIntroCard(
  letter: AlphabetLetterItem,
  options: BuildLetterIntroOptions = {}
): ScriptIntroCard {
  const { includeForms = false, includeWord = false, showFocusReminder = false } = options;
  const isRightOnly = letter.joiningType === "right_only";
  const hasLetterNameAudio = Boolean(letter.audioUrl && letter.audioKind === "letter_name");
  const displayName = DUTCH_LETTER_NAME_BY_ORDER[letter.orderSyriac] ?? letter.nameLat;
  const contrastHint =
    includeForms || includeWord ? null : (CONTRAST_TWIN_BY_ORDER[letter.orderSyriac] ?? null);

  return {
    id: `intro_${letter.id}`,
    orderSyriac: letter.orderSyriac,
    sertoMain: letter.sertoIsolated,
    soundDisplay: letter.latinChar,
    titleNl: displayName,
    acrophonicParts: buildAcrophonicParts(displayName, letter.latinChar),
    phoneticMirrorNl: PHONETIC_MIRROR_BY_ORDER[letter.orderSyriac] ?? null,
    // Omit shape cue when a contrast hint already describes the shape (no double box on Waw)
    visualShapeCueNl:
      includeForms || includeWord || contrastHint
        ? null
        : (VISUAL_SHAPE_CUE_BY_ORDER[letter.orderSyriac] ?? null),
    focusReminderNl:
      !includeForms && !includeWord && showFocusReminder
        ? "Onthoud eerst alleen de vorm en de klank"
        : null,
    audioLabelNl: hasLetterNameAudio ? `Tik om "${displayName}" te horen` : null,
    contrastHint,
    joiningRuleNl: includeForms
      ? isRightOnly
        ? "Verbindt alleen naar rechts"
        : "Verbindt twee kanten op"
      : undefined,
    joiningType: includeForms ? letter.joiningType : undefined,
    forms: includeForms
      ? {
          isolated: letter.sertoIsolated,
          initial: letter.sertoInitial || letter.sertoIsolated,
          medial: letter.sertoMedial || "",
          final: letter.sertoFinal || letter.sertoIsolated,
        }
      : undefined,
    exampleWord: includeWord ? pickExampleForLetter(letter) : undefined,
    audioUrl: hasLetterNameAudio ? letter.audioUrl : null,
    audioAltUrl: hasLetterNameAudio ? letter.audioAltUrl : null,
  };
}

/**
 * Builds an introduction card for a Surayt Zow'o vowel rendered on a visible Bet carrier.
 */
export function buildVowelIntroCard(vowel: AlphabetVowelItem): ScriptIntroCard {
  const firstExample = vowel.examples.find((ex) => Boolean(ex.audioUrl)) ?? vowel.examples[0];
  const shortHint =
    vowel.position === "below"
      ? "Korte klinker onder de medeklinker"
      : vowel.position === "above"
        ? "Klinker boven de medeklinker"
        : "Klinker geschreven als letter";

  return {
    id: `intro_${vowel.id}`,
    sertoMain: formatVowelCarrierSerto(vowel.symbolSerto),
    soundDisplay: vowel.latinValue,
    titleNl: vowel.nameLat,
    acrophonicParts: null,
    phoneticMirrorNl: shortHint,
    visualShapeCueNl: null,
    focusReminderNl: null,
    audioLabelNl: vowel.audioUrl ? `Tik om "${vowel.nameLat}" te horen` : null,
    contrastHint: null,
    exampleWord: firstExample
      ? {
          serto: firstExample.suraytSerto,
          highlightSerto: null,
          latin: firstExample.suraytLat,
          translationNl: firstExample.translationNl,
          audioUrl: firstExample.audioUrl,
          audioAltUrl: firstExample.audioAltUrl,
        }
      : undefined,
    audioUrl: vowel.audioUrl,
    audioAltUrl: vowel.audioAltUrl,
  };
}

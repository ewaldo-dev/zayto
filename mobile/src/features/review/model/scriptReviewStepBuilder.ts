import {
  AlphabetLetterItem,
  AlphabetVowelItem,
  DueScriptReviewCard,
} from "../../../core/db/repositories";
import { SkillPillar } from "../../../db/schema";
import { ScriptItemKind } from "../../../engine/scriptItemKind";
import {
  AlphabetQuizQuestion,
  buildAudioToSertoQuestion,
  buildJoiningToLetterQuestion,
  buildLatinToSertoQuestion,
  buildSertoToLatinQuestion,
  buildVowelToSoundQuestion,
  formatVowelCarrierSerto,
  formatVowelQuizLabel,
} from "../../alphabet/engine/alphabetQuiz";
import { getDutchLetterName } from "../../alphabet/engine/scriptLetterMeta";
import { QuizOptionItem } from "../../quiz/components/QuizOptionList";

export type ScriptReviewQuestionType =
  "serto_to_latin" | "latin_to_serto" | "audio_to_serto" | "joining_to_letter" | "vowel_to_sound";

export interface ScriptReviewStep {
  type: "script_review";
  stepKey: string;
  itemId: string;
  itemType: "letter" | "vowel";
  itemKind: ScriptItemKind;
  questionType: ScriptReviewQuestionType;
  promptTitleNl: string;
  promptSerto?: string;
  promptSubtitleNl?: string;
  audioUrl?: string | null;
  audioAltUrl?: string | null;
  options: QuizOptionItem[];
  correctOptionId: string;
  correctSerto: string;
  correctSound: string;
  correctNameLat: string;
  skillPillar: SkillPillar;
  repetitions: number;
  lapses: number;
  isRetry?: boolean;
}

interface BuiltScriptQuestion {
  question: AlphabetQuizQuestion;
  skillPillar: SkillPillar;
}

function preferredSertoQuestionType(card: DueScriptReviewCard): ScriptReviewQuestionType {
  return card.repetitions % 2 === 0 ? "serto_to_latin" : "latin_to_serto";
}

function buildQuestionForType(
  type: ScriptReviewQuestionType,
  letter: AlphabetLetterItem | undefined,
  vowel: AlphabetVowelItem | undefined,
  allLetters: readonly AlphabetLetterItem[],
  allVowels: readonly AlphabetVowelItem[],
  rng: () => number,
  seq: number
): BuiltScriptQuestion | null {
  if (type === "vowel_to_sound") {
    if (!vowel) return null;
    const suraytVowels = allVowels.filter(
      (candidate) =>
        candidate.system === "surayt" && Boolean(candidate.symbolSerto && candidate.latinValue)
    );
    const pool = suraytVowels.length >= 4 ? suraytVowels : [...allVowels];
    const question = buildVowelToSoundQuestion(vowel, pool, rng, seq);
    return question ? { question, skillPillar: "serto_reading" } : null;
  }

  if (!letter) return null;
  if (type === "audio_to_serto") {
    const question = buildAudioToSertoQuestion(letter, [...allLetters], rng, seq);
    return question ? { question, skillPillar: "listening" } : null;
  }
  if (type === "joining_to_letter") {
    const question = buildJoiningToLetterQuestion(letter, [...allLetters], rng, seq);
    return question ? { question, skillPillar: "grammar_roots" } : null;
  }
  const question =
    type === "latin_to_serto"
      ? buildLatinToSertoQuestion(letter, [...allLetters], rng, seq)
      : buildSertoToLatinQuestion(letter, [...allLetters], rng, seq);
  return question ? { question, skillPillar: "serto_reading" } : null;
}

function toQuizOptions(question: AlphabetQuizQuestion): QuizOptionItem[] {
  return question.options.map((option) => ({
    id: option.id,
    labelPrimary: option.label,
    isCorrect: option.id === question.correctOptionId,
  }));
}

/**
 * Builds one multiple-choice review step for a due script card. Base letters target a
 * still-missing pillar first and then rotate over actually available modalities; variants
 * and vowels use the only runtime-available channel (`serto_reading`).
 */
export function buildScriptReviewStep(
  card: DueScriptReviewCard,
  allLetters: readonly AlphabetLetterItem[],
  allVowels: readonly AlphabetVowelItem[],
  seq: number,
  silentMode = false,
  rng: () => number = Math.random
): ScriptReviewStep | null {
  const letter = card.letter;
  const vowel = card.vowel;
  let candidates: ScriptReviewQuestionType[] = [];

  if (card.itemKind === "vowel") {
    candidates = ["vowel_to_sound"];
  } else if (card.itemKind === "variant") {
    candidates = [preferredSertoQuestionType(card)];
  } else if (letter) {
    const passed = new Set(card.passedPillars);
    const preferredSerto = preferredSertoQuestionType(card);
    const audioAvailable =
      !silentMode && letter.audioKind === "letter_name" && Boolean(letter.audioUrl);

    if (!passed.has("serto_reading")) candidates.push(preferredSerto);
    if (!passed.has("listening") && audioAvailable) candidates.push("audio_to_serto");
    if (!passed.has("grammar_roots")) candidates.push("joining_to_letter");

    const available: ScriptReviewQuestionType[] = [preferredSerto];
    if (audioAvailable) available.push("audio_to_serto");
    if (letter.sertoIsolated.trim()) available.push("joining_to_letter");
    const rotationStart = (card.repetitions + seq) % available.length;
    const rotated = [...available.slice(rotationStart), ...available.slice(0, rotationStart)];
    candidates.push(...rotated, "serto_to_latin", "latin_to_serto");
  }

  const uniqueCandidates = Array.from(new Set(candidates));
  let built: BuiltScriptQuestion | null = null;
  for (const type of uniqueCandidates) {
    built = buildQuestionForType(type, letter, vowel, allLetters, allVowels, rng, seq);
    if (built) break;
  }
  if (!built) return null;

  const { question, skillPillar } = built;
  const correctOption = question.options.find((option) => option.id === question.correctOptionId);
  const correctSerto =
    card.itemType === "vowel"
      ? formatVowelCarrierSerto(
          vowel?.symbolSerto ?? question.promptSerto ?? correctOption?.label ?? ""
        )
      : (letter?.sertoIsolated ?? question.promptSerto ?? correctOption?.label ?? "");
  const correctSound =
    card.itemType === "vowel"
      ? vowel
        ? formatVowelQuizLabel(vowel)
        : (correctOption?.label ?? "")
      : (letter?.latinChar ?? correctOption?.label ?? "");
  const correctNameLat =
    card.itemType === "vowel"
      ? (vowel?.nameLat ?? correctOption?.sublabel ?? "")
      : letter
        ? getDutchLetterName(letter.orderSyriac, letter.nameLat)
        : (correctOption?.sublabel ?? "");

  return {
    type: "script_review",
    stepKey: `script_rev_${seq}_${built.question.type}_${card.itemId}`,
    itemId: card.itemId,
    itemType: card.itemType,
    itemKind: card.itemKind,
    questionType: built.question.type as ScriptReviewQuestionType,
    promptTitleNl: question.promptTitleNl,
    promptSerto: question.promptSerto,
    promptSubtitleNl: question.promptSubtitleNl,
    audioUrl: built.question.type === "audio_to_serto" ? question.audioUrl : null,
    audioAltUrl: built.question.type === "audio_to_serto" ? question.audioAltUrl : null,
    options: toQuizOptions(question),
    correctOptionId: question.correctOptionId,
    correctSerto,
    correctSound,
    correctNameLat,
    skillPillar,
    repetitions: card.repetitions,
    lapses: card.lapses,
    isRetry: undefined,
  };
}

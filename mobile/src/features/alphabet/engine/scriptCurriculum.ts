import {
  AlphabetLetterItem,
  AlphabetVowelItem,
  ExamResultRow,
  ScriptLessonProgressEntry,
} from "../../../core/db/repositories";
import { WordRow } from "../../../db/schema";
import {
  AlphabetQuizQuestion,
  buildAudioToSertoQuestion,
  buildJoiningToLetterQuestion,
  buildLatinToSertoQuestion,
  buildSertoToLatinQuestion,
  buildVowelToSoundQuestion,
  formatVowelCarrierSerto,
} from "./alphabetQuiz";
import {
  buildSyllableReadingQuestion,
  SCRIPT_PHASE_EXAM_KEY,
  VOCALIZED_SYLLABLES,
} from "./scriptExamEngine";
import {
  CONTRAST_TWIN_BY_ORDER,
  ContrastTwinHint,
  DUTCH_LETTER_NAME_BY_ORDER,
  PHONETIC_MIRROR_BY_ORDER,
  VISUAL_SHAPE_CUE_BY_ORDER,
} from "./scriptLetterMeta";
import { buildScriptSpeakPrompts, ScriptSpeakPrompt } from "./scriptPronunciationMeta";

export {
  CONTRAST_TWIN_BY_ORDER,
  ContrastTwinHint,
  DUTCH_LETTER_NAME_BY_ORDER,
  PHONETIC_MIRROR_BY_ORDER,
  VISUAL_SHAPE_CUE_BY_ORDER,
};

export type ScriptLessonId =
  | "script_01_letters_a"
  | "script_02_letters_b"
  | "script_03_letters_c"
  | "script_04_joining_forms"
  | "script_04_forms_begadkefat"
  | "script_05_vowels_zowe";

export interface ScriptPreviewPair {
  serto: string;
  sound: string;
}

export interface ScriptLessonDefinition {
  id: ScriptLessonId;
  order: number;
  cefrLevel: "Pre-A1";
  titleNl: string;
  dashboardTitleNl: string;
  subtitleNl: string;
  roundMetaNl: string;
  shortActivityNl: string;
  learningOutcomeNl: string;
  estimatedMinutes: number;
  sertoPreview: string;
  previewPairs: ScriptPreviewPair[];
  previewTotalCount: number;
  targetOrderSyriac: number[];
  cumulativeOrderSyriac: number[];
  mode: "base_letters" | "joining_forms" | "variants" | "vowels";
}

export const SCRIPT_PASS_THRESHOLD_PCT = 80;
export const SCRIPT_PLACEMENT_PASS_PCT = 80;

/**
 * Five progressive, bite-sized script lessons placed before Part 1 vocabulary chapters:
 * 1-3 teach all 22 classical Syriac letters in micro-loops of 2-3 letters at a time,
 * 4 teaches RTL joining forms + the 9 Begadkefat/extended Surayt variants,
 * 5 teaches the 7 Surayt Zow'e vowels rendered on a visible Beṯ carrier.
 */
export const SCRIPT_LESSONS: ScriptLessonDefinition[] = [
  {
    id: "script_01_letters_a",
    order: 1,
    cefrLevel: "Pre-A1",
    titleNl: "Letters: Olaf – Zay",
    dashboardTitleNl: "Je eerste 7 letters",
    subtitleNl: "7 basisletters, korte rondes",
    roundMetaNl: "7 basisletters in 3 rondes",
    shortActivityNl: "Luister, herken en oefen je eerste letters",
    learningOutcomeNl: "Herken en spreek de eerste 7 Serto-letters uit.",
    estimatedMinutes: 2,
    sertoPreview: "ܐ ܒ ܓ ܕ ܗ ܘ ܙ",
    previewPairs: [
      { serto: "ܐ", sound: "a" },
      { serto: "ܒ", sound: "b" },
      { serto: "ܓ", sound: "g" },
      { serto: "ܕ", sound: "d" },
    ],
    previewTotalCount: 7,
    targetOrderSyriac: [1, 2, 4, 7, 9, 10, 11],
    cumulativeOrderSyriac: [],
    mode: "base_letters",
  },
  {
    id: "script_02_letters_b",
    order: 2,
    cefrLevel: "Pre-A1",
    titleNl: "Letters: Ḥeṯ – Semkaṯ",
    dashboardTitleNl: "De volgende 8 letters",
    subtitleNl: "8 basisletters met herhaling",
    roundMetaNl: "8 basisletters in 3 rondes",
    shortActivityNl: "Leer 8 nieuwe letters met directe herhaling",
    learningOutcomeNl: "Leer de volgende 8 basisletters met directe herhaling.",
    estimatedMinutes: 3,
    sertoPreview: "ܚ ܛ ܝ ܟ ܠ ܡ ܢ ܣ",
    previewPairs: [
      { serto: "ܚ", sound: "ḥ" },
      { serto: "ܛ", sound: "ṭ" },
      { serto: "ܝ", sound: "y" },
      { serto: "ܟ", sound: "k" },
    ],
    previewTotalCount: 8,
    targetOrderSyriac: [13, 14, 15, 16, 18, 19, 20, 21],
    cumulativeOrderSyriac: [1, 2, 4, 7, 9, 10, 11],
    mode: "base_letters",
  },
  {
    id: "script_03_letters_c",
    order: 3,
    cefrLevel: "Pre-A1",
    titleNl: "Letters: Ce – Taw",
    dashboardTitleNl: "De laatste 7 letters",
    subtitleNl: "7 basisletters met herhaling",
    roundMetaNl: "7 basisletters in 3 rondes",
    shortActivityNl: "Maak het basisalfabet van 22 letters compleet",
    learningOutcomeNl: "Maak het volledige basisalfabet van 22 letters compleet.",
    estimatedMinutes: 3,
    sertoPreview: "ܥ ܦ ܨ ܩ ܪ ܫ ܬ",
    previewPairs: [
      { serto: "ܥ", sound: "c" },
      { serto: "ܦ", sound: "f" },
      { serto: "ܨ", sound: "ṣ" },
      { serto: "ܩ", sound: "q" },
    ],
    previewTotalCount: 7,
    targetOrderSyriac: [22, 23, 25, 26, 27, 28, 30],
    cumulativeOrderSyriac: [1, 2, 4, 7, 9, 10, 11, 13, 14, 15, 16, 18, 19, 20, 21],
    mode: "base_letters",
  },
  {
    id: "script_04_joining_forms",
    order: 4,
    cefrLevel: "Pre-A1",
    titleNl: "Letters verbinden",
    dashboardTitleNl: "Letters verbinden",
    subtitleNl: "2-vormige & 4-vormige basisletters",
    roundMetaNl: "7 basisletters in 2 rondes",
    shortActivityNl: "Ontdek hoe basisletters aan elkaar vastzitten",
    learningOutcomeNl: "Herken hoe Serto-basisletters veranderen aan het begin, midden en einde.",
    estimatedMinutes: 2,
    sertoPreview: "ܐ ܕ ܘ ܒ ܟ ܠ ܡ",
    previewPairs: [
      { serto: "ܐ", sound: "a" },
      { serto: "ܒ", sound: "b" },
      { serto: "ܠ", sound: "l" },
      { serto: "ܡ", sound: "m" },
    ],
    previewTotalCount: 7,
    targetOrderSyriac: [1, 7, 10, 2, 16, 18, 19],
    cumulativeOrderSyriac: [1, 2, 4, 7, 9, 10, 11, 13, 14, 15, 16, 18, 19, 20, 21],
    mode: "joining_forms",
  },
  {
    id: "script_04_forms_begadkefat",
    order: 5,
    cefrLevel: "Pre-A1",
    titleNl: "Klankvarianten",
    dashboardTitleNl: "9 klankvarianten",
    subtitleNl: "Puntjes boven en onder letters",
    roundMetaNl: "9 klankvarianten in 3 rondes",
    shortActivityNl: "Leer de 9 klankvarianten met puntjes",
    learningOutcomeNl: "Herken de 9 Surayt-klankvarianten op basis van puntjes boven en onder.",
    estimatedMinutes: 3,
    sertoPreview: "ܒ݂ ܓܼ ܔ ܕ݂ ܙ̰ ܟܼ ܦ݁ ܫ̰ ܬܼ",
    previewPairs: [
      { serto: "ܒ݂", sound: "v" },
      { serto: "ܓܼ", sound: "ġ" },
      { serto: "ܟܼ", sound: "x" },
      { serto: "ܦ݁", sound: "p" },
    ],
    previewTotalCount: 9,
    targetOrderSyriac: [3, 5, 6, 8, 12, 17, 24, 29, 31],
    cumulativeOrderSyriac: [2, 4, 7, 16, 23, 30],
    mode: "variants",
  },
  {
    id: "script_05_vowels_zowe",
    order: 6,
    cefrLevel: "Pre-A1",
    titleNl: "Klinkers (Zow'e)",
    dashboardTitleNl: "Klinkers & lettergrepen",
    subtitleNl: "7 Surayt-klinkers & korte lettergrepen",
    roundMetaNl: "7 klinkers & lettergrepen in 3 rondes",
    shortActivityNl: "Lees de 7 klinkertekens op een dragerletter",
    learningOutcomeNl: "Lees de 7 Surayt-klinkertekens en begin direct met echte woorden.",
    estimatedMinutes: 2,
    sertoPreview: "ܒܰ ܒܳ ܒܶ ܒܷ ܒܝ ܒܘ",
    previewPairs: [
      { serto: "ܒܰ", sound: "a" },
      { serto: "ܒܳ", sound: "o" },
      { serto: "ܒܶ", sound: "e" },
      { serto: "ܒܝ", sound: "i" },
    ],
    previewTotalCount: 7,
    targetOrderSyriac: [],
    cumulativeOrderSyriac: [],
    mode: "vowels",
  },
];

export interface AcrophonicNameParts {
  highlight: string;
  rest: string;
}

export interface ScriptIntroCard {
  id: string;
  orderSyriac?: number;
  sertoMain: string;
  soundDisplay: string;
  titleNl: string;
  acrophonicParts: AcrophonicNameParts | null;
  phoneticMirrorNl: string | null;
  visualShapeCueNl: string | null;
  focusReminderNl: string | null;
  audioLabelNl: string | null;
  contrastHint: ContrastTwinHint | null;
  joiningRuleNl?: string;
  joiningType?: "dual" | "right_only";
  forms?: {
    isolated: string;
    initial: string;
    medial: string;
    final: string;
  };
  exampleWord?: {
    serto: string;
    highlightSerto: string | null;
    latin: string;
    translationNl: string;
    audioUrl: string | null;
    audioAltUrl: string | null;
  };
  audioUrl: string | null;
  audioAltUrl: string | null;
}

export type ScriptLessonStep =
  | { kind: "intro"; card: ScriptIntroCard }
  | { kind: "quiz"; question: AlphabetQuizQuestion }
  | { kind: "speak"; prompt: ScriptSpeakPrompt };

export interface ScriptLessonDeck {
  lesson: ScriptLessonDefinition;
  steps: ScriptLessonStep[];
  introCards: ScriptIntroCard[];
  questions: AlphabetQuizQuestion[];
  speakPrompts: ScriptSpeakPrompt[];
  totalQuizQuestions: number;
}

export type ScriptLessonVisualState = "completed" | "active" | "in_progress" | "upcoming";

export interface ScriptLessonStatusItem {
  lesson: ScriptLessonDefinition;
  state: ScriptLessonVisualState;
  bestScore: number | null;
  isLocked: boolean;
}

export interface ScriptPhaseSummary {
  lessons: ScriptLessonStatusItem[];
  completedCount: number;
  totalCount: number;
  isCompleted: boolean;
  isSkipped: boolean;
  activeLesson: ScriptLessonDefinition | null;
  phaseExamKey: string;
  phaseExamPassed: boolean;
  phaseExamBestScore: number | null;
  phaseExamNeedsRemediation: boolean;
  isPhaseExamUnlocked: boolean;
  isPhaseExamReady: boolean;
  isPhaseFullyPassed: boolean;
  isPlacementRelevant: boolean;
}

function getScriptLessonById(id: string): ScriptLessonDefinition | null {
  return SCRIPT_LESSONS.find((l) => l.id === id) ?? null;
}

export function getNextScriptLesson(currentId: string): ScriptLessonDefinition | null {
  const idx = SCRIPT_LESSONS.findIndex((l) => l.id === currentId);
  if (idx < 0 || idx + 1 >= SCRIPT_LESSONS.length) return null;
  return SCRIPT_LESSONS[idx + 1];
}

export function resolveScriptPhaseSummary(
  progressMap: Record<string, ScriptLessonProgressEntry>,
  isSkipped: boolean,
  phaseExamResult: ExamResultRow | null = null
): ScriptPhaseSummary {
  let completedCount = 0;
  let activeLesson: ScriptLessonDefinition | null = null;

  const items: ScriptLessonStatusItem[] = SCRIPT_LESSONS.map((lesson) => {
    const entry = progressMap[lesson.id];
    const isPassed =
      entry?.status === "completed" ||
      (typeof entry?.bestScore === "number" && entry.bestScore >= SCRIPT_PASS_THRESHOLD_PCT);

    if (isPassed) {
      completedCount += 1;
      return {
        lesson,
        state: "completed",
        bestScore: entry?.bestScore ?? 100,
        isLocked: false,
      };
    }

    if (!activeLesson) {
      activeLesson = lesson;
      return {
        lesson,
        state: "active",
        bestScore: entry?.bestScore ?? null,
        isLocked: false,
      };
    }

    const state: ScriptLessonVisualState = entry ? "in_progress" : "upcoming";
    return {
      lesson,
      state,
      bestScore: entry?.bestScore ?? null,
      isLocked: state === "upcoming" && !isSkipped,
    };
  });

  const isCompleted = completedCount === SCRIPT_LESSONS.length;
  const phaseExamPassed = Boolean(phaseExamResult?.passed);
  const phaseExamNeedsRemediation = !phaseExamPassed && Boolean(phaseExamResult?.needsRemediation);
  const isPhaseExamUnlocked = isCompleted || phaseExamPassed || isSkipped;
  const isPhaseExamReady = isCompleted && !phaseExamPassed && !isSkipped;
  const isPhaseFullyPassed = phaseExamPassed || isSkipped;
  const isPlacementRelevant = !isPhaseFullyPassed && !isCompleted;

  return {
    lessons: items,
    completedCount,
    totalCount: SCRIPT_LESSONS.length,
    isCompleted,
    isSkipped,
    activeLesson,
    phaseExamKey: SCRIPT_PHASE_EXAM_KEY,
    phaseExamPassed,
    phaseExamBestScore: phaseExamResult ? phaseExamResult.bestScore : null,
    phaseExamNeedsRemediation,
    isPhaseExamUnlocked,
    isPhaseExamReady,
    isPhaseFullyPassed,
    isPlacementRelevant,
  };
}

function buildAcrophonicParts(nameLat: string, latinChar: string): AcrophonicNameParts | null {
  const cleanName = nameLat.trim();
  const cleanSound = latinChar.trim().toLowerCase();
  if (!cleanName || !cleanSound) return null;
  // For variant names like "Beṯ (zacht: v)", don't force misleading initial-letter highlighting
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

const VARIANT_ORDERS = new Set([3, 5, 6, 8, 12, 17, 24, 29, 31]);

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

interface BuildLetterIntroOptions {
  includeForms?: boolean;
  includeWord?: boolean;
  showFocusReminder?: boolean;
}

function buildLetterIntroCard(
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

function buildVowelIntroCard(vowel: AlphabetVowelItem): ScriptIntroCard {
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

function pickUnique<T>(items: readonly T[], count: number, rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

/**
 * Splits target items into working-memory-safe micro-chunks of 2-3 items
 * (Cowan, 2001: 3 +/- 1 unchunked items).
 */
function splitIntoMicroChunks<T>(items: readonly T[]): T[][] {
  if (items.length <= 3) return items.length > 0 ? [[...items]] : [];
  const sizes =
    items.length === 7
      ? [3, 2, 2]
      : items.length === 8
        ? [3, 3, 2]
        : items.length === 9
          ? [3, 3, 3]
          : items.length === 4
            ? [2, 2]
            : items.length === 5
              ? [2, 3]
              : items.length === 6
                ? [3, 3]
                : [];

  const chunks: T[][] = [];
  if (sizes.length > 0) {
    let cursor = 0;
    for (const sz of sizes) {
      chunks.push(items.slice(cursor, cursor + sz));
      cursor += sz;
    }
    return chunks;
  }

  for (let i = 0; i < items.length; i += 3) {
    chunks.push(items.slice(i, i + 3));
  }
  return chunks;
}

/**
 * Builds an interleaved micro-loop deck of teach-first intro cards and immediate retrieval
 * questions for one script lesson.
 */
export function buildScriptLessonDeck(
  lessonId: string,
  allLetters: readonly AlphabetLetterItem[],
  allVowels: readonly AlphabetVowelItem[],
  options: {
    silentMode?: boolean;
    speakingEnabled?: boolean;
    anchorWords?: readonly WordRow[];
    rng?: () => number;
  } = {}
): ScriptLessonDeck | null {
  const lesson = getScriptLessonById(lessonId);
  if (!lesson) return null;

  const {
    silentMode = false,
    speakingEnabled = true,
    anchorWords = [],
    rng = Math.random,
  } = options;
  const steps: ScriptLessonStep[] = [];
  const introCards: ScriptIntroCard[] = [];
  const questions: AlphabetQuizQuestion[] = [];
  const speakPrompts: ScriptSpeakPrompt[] = [];

  const pushIntro = (card: ScriptIntroCard) => {
    introCards.push(card);
    steps.push({ kind: "intro", card });
  };

  const pushQuestion = (q: AlphabetQuizQuestion | null) => {
    if (!q) return;
    questions.push(q);
    steps.push({ kind: "quiz", question: q });
  };

  const appendSpeakPrompts = (prompts: readonly ScriptSpeakPrompt[]) => {
    if (!speakingEnabled || silentMode) return;
    for (const prompt of prompts) {
      speakPrompts.push(prompt);
      steps.push({ kind: "speak", prompt });
    }
  };

  if (lesson.mode === "vowels") {
    const suraytVowels = allVowels.filter(
      (v) => v.system === "surayt" && Boolean(v.symbolSerto && v.latinValue)
    );
    const vowelPool =
      suraytVowels.length >= 4
        ? suraytVowels
        : allVowels.filter((v) => Boolean(v.symbolSerto && v.latinValue));

    for (const chunk of splitIntoMicroChunks(vowelPool)) {
      for (const v of chunk) {
        pushIntro(buildVowelIntroCard(v));
      }
      for (const v of pickUnique(chunk, chunk.length, rng)) {
        pushQuestion(buildVowelToSoundQuestion(v, vowelPool, rng, questions.length));
      }
    }

    // Short mixed reinforcement burst + vocalized syllable decoding bridge toward Deel 2
    for (const v of pickUnique(vowelPool, Math.min(2, vowelPool.length), rng)) {
      pushQuestion(buildVowelToSoundQuestion(v, vowelPool, rng, questions.length));
    }
    const fallbackVowelId = vowelPool[0]?.id ?? "vowel_ftoho";
    for (const syl of pickUnique(VOCALIZED_SYLLABLES, 3, rng)) {
      pushQuestion(buildSyllableReadingQuestion(syl, rng, questions.length, fallbackVowelId));
    }

    appendSpeakPrompts(
      buildScriptSpeakPrompts({
        lessonId: lesson.id,
        mode: lesson.mode,
        targetLetters: [],
        vowels: vowelPool,
        anchorWords,
      })
    );

    return {
      lesson,
      steps,
      introCards,
      questions,
      speakPrompts,
      totalQuizQuestions: questions.length,
    };
  }

  const targetSet = new Set(lesson.targetOrderSyriac);
  const cumulativeSet = new Set(lesson.cumulativeOrderSyriac);

  const targetLetters = allLetters.filter((l) => targetSet.has(l.orderSyriac));
  const cumulativeLetters = allLetters.filter((l) => cumulativeSet.has(l.orderSyriac));

  if (lesson.mode === "base_letters") {
    const chunks = splitIntoMicroChunks(targetLetters);
    const seenLetters: AlphabetLetterItem[] = [...cumulativeLetters];
    const isFirstLesson = lesson.order === 1;
    let qFlip = 0;
    let introIdx = 0;

    for (const chunk of chunks) {
      for (const letter of chunk) {
        pushIntro(
          buildLetterIntroCard(letter, {
            includeForms: false,
            includeWord: false,
            showFocusReminder: isFirstLesson && introIdx < 2,
          })
        );
        introIdx += 1;
      }
      seenLetters.push(...chunk);

      // Immediate retrieval practice using ONLY letters the learner has already seen (3 -> 4 options)
      const availableDistractors = Math.min(3, Math.max(2, seenLetters.length - 1));
      for (const letter of pickUnique(chunk, chunk.length, rng)) {
        let q: AlphabetQuizQuestion | null = null;
        if (
          !silentMode &&
          qFlip % 2 === 0 &&
          letter.audioKind === "letter_name" &&
          letter.audioUrl
        ) {
          q = buildAudioToSertoQuestion(
            letter,
            seenLetters,
            rng,
            questions.length,
            availableDistractors
          );
        } else {
          q = buildSertoToLatinQuestion(
            letter,
            seenLetters,
            rng,
            questions.length,
            availableDistractors
          );
        }
        qFlip += 1;
        if (!q) {
          q = buildSertoToLatinQuestion(
            letter,
            seenLetters,
            rng,
            questions.length,
            availableDistractors
          );
        }
        pushQuestion(q);
      }
    }

    // Final consolidation burst: reverse recognition (Latin -> Serto) + cumulative review
    for (const letter of pickUnique(targetLetters, Math.min(2, targetLetters.length), rng)) {
      pushQuestion(buildLatinToSertoQuestion(letter, seenLetters, rng, questions.length));
    }
    for (const prevLetter of pickUnique(
      cumulativeLetters,
      Math.min(2, cumulativeLetters.length),
      rng
    )) {
      const q =
        !silentMode && prevLetter.audioKind === "letter_name" && prevLetter.audioUrl
          ? buildAudioToSertoQuestion(prevLetter, seenLetters, rng, questions.length)
          : buildSertoToLatinQuestion(prevLetter, seenLetters, rng, questions.length);
      pushQuestion(q);
    }
  } else if (lesson.mode === "joining_forms") {
    // Lesson 4: base letters in two clean groups (2-form right-only first, then 4-form dual-joining)
    const orderedTargets = lesson.targetOrderSyriac
      .map((order) => targetLetters.find((l) => l.orderSyriac === order))
      .filter((l): l is AlphabetLetterItem => Boolean(l));
    const chunks = splitIntoMicroChunks(orderedTargets);

    for (const chunk of chunks) {
      for (const baseLetter of chunk) {
        pushIntro(buildLetterIntroCard(baseLetter, { includeForms: true, includeWord: false }));
      }
      for (const baseLetter of pickUnique(chunk, chunk.length, rng)) {
        const joinQ = buildJoiningToLetterQuestion(baseLetter, allLetters, rng, questions.length);
        pushQuestion(
          joinQ ?? buildSertoToLatinQuestion(baseLetter, allLetters, rng, questions.length)
        );
      }
    }

    for (const baseLetter of pickUnique(orderedTargets, Math.min(2, orderedTargets.length), rng)) {
      const joinQ = buildJoiningToLetterQuestion(baseLetter, allLetters, rng, questions.length);
      if (joinQ) pushQuestion(joinQ);
    }
  } else {
    // Lesson 5 (variants): 9 Begadkefat/extended variants WITHOUT joining-form walls
    const chunks = splitIntoMicroChunks(targetLetters);

    for (const chunk of chunks) {
      for (const variant of chunk) {
        pushIntro(buildLetterIntroCard(variant, { includeForms: false, includeWord: true }));
      }
      for (const variant of pickUnique(chunk, Math.min(2, chunk.length), rng)) {
        pushQuestion(buildSertoToLatinQuestion(variant, allLetters, rng, questions.length));
      }
    }

    for (const variant of pickUnique(targetLetters, Math.min(2, targetLetters.length), rng)) {
      pushQuestion(buildLatinToSertoQuestion(variant, allLetters, rng, questions.length));
    }
  }

  appendSpeakPrompts(
    buildScriptSpeakPrompts({
      lessonId: lesson.id,
      mode: lesson.mode,
      targetLetters,
      vowels: allVowels,
      anchorWords,
    })
  );

  return {
    lesson,
    steps,
    introCards,
    questions,
    speakPrompts,
    totalQuizQuestions: questions.length,
  };
}

/**
 * Builds a focused 5-question remediation or weak-character practice deck
 * targeting missed letter/vowel IDs (from Fasetoets 1 or SRS weak items).
 */
export function buildScriptRemediationDeck(
  targetItemIds: readonly string[],
  allLetters: readonly AlphabetLetterItem[],
  allVowels: readonly AlphabetVowelItem[],
  options: { silentMode?: boolean; rng?: () => number; count?: number } = {}
): AlphabetQuizQuestion[] {
  const { silentMode = false, rng = Math.random, count = 5 } = options;
  const letterById = new Map(allLetters.map((l) => [l.id, l]));
  const vowelById = new Map(allVowels.map((v) => [v.id, v]));
  const suraytVowels = allVowels.filter(
    (v) => v.system === "surayt" && Boolean(v.symbolSerto && v.latinValue)
  );
  const vowelPool = suraytVowels.length >= 4 ? suraytVowels : allVowels;

  const questions: AlphabetQuizQuestion[] = [];
  const uniqueIds = Array.from(new Set(targetItemIds));

  for (let i = 0; i < uniqueIds.length && questions.length < count; i++) {
    const id = uniqueIds[i];
    const letter = letterById.get(id);
    if (letter) {
      let q: AlphabetQuizQuestion | null = null;
      if (!silentMode && i % 3 === 0 && letter.audioKind === "letter_name" && letter.audioUrl) {
        q = buildAudioToSertoQuestion(letter, allLetters, rng, questions.length);
      } else if (i % 3 === 1) {
        q = buildLatinToSertoQuestion(letter, allLetters, rng, questions.length);
      }
      if (!q) q = buildSertoToLatinQuestion(letter, allLetters, rng, questions.length);
      if (q) questions.push(q);
      continue;
    }

    const vowel = vowelById.get(id);
    if (vowel) {
      const q = buildVowelToSoundQuestion(vowel, vowelPool, rng, questions.length);
      if (q) questions.push(q);
    }
  }

  // Pad up to `count` questions with base letters if fewer than 5 specific items were missed
  const fallbackPool = pickUnique(allLetters, Math.max(count, 6), rng);
  let cursor = 0;
  while (questions.length < count && cursor < fallbackPool.length) {
    const q = buildSertoToLatinQuestion(fallbackPool[cursor], allLetters, rng, questions.length);
    if (q) questions.push(q);
    cursor += 1;
  }

  return questions;
}

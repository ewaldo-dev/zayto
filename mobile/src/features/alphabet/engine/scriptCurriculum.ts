import type { ExamLevel } from "../../../core/config/examLevelOptions";
import { ExamResultRow, ScriptLessonProgressEntry } from "../../../core/db/repositories";
import { SertoContextualForm } from "../../../engine/suraytLinguistics";
import { WritingStage } from "../../writing/model/writingTypes";
import { AlphabetQuizQuestion } from "./alphabetQuiz";
import { SCRIPT_PHASE_EXAM_KEY } from "./scriptExamEngine";
import {
  CONTRAST_TWIN_BY_ORDER,
  ContrastTwinHint,
  DUTCH_LETTER_NAME_BY_ORDER,
  PHONETIC_MIRROR_BY_ORDER,
  VISUAL_SHAPE_CUE_BY_ORDER,
} from "./scriptLetterMeta";
import { ScriptSpeakPrompt } from "./scriptPronunciationMeta";
import { getScriptRoundsOfLesson, SCRIPT_ROUNDS, type ScriptRoundDefinition } from "./scriptRounds";

export {
  CONTRAST_TWIN_BY_ORDER,
  ContrastTwinHint,
  DUTCH_LETTER_NAME_BY_ORDER,
  PHONETIC_MIRROR_BY_ORDER,
  VISUAL_SHAPE_CUE_BY_ORDER,
};
export { buildScriptLessonDeck } from "./scriptLessonDeckBuilder";
export {
  buildScriptRemediationDeck,
  buildScriptSpeakingCatchUpDeck,
  buildSingleItemWeakDeck,
} from "./scriptPracticeDeckBuilder";
export {
  convertAudioStepsForSilentMode,
  convertWriteStepsForSkipMode,
} from "./scriptDeckTransforms";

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

/**
 * Six progressive, bite-sized script lessons placed before Part 1 vocabulary chapters:
 * 1-3 teach all 22 classical Syriac letters in micro-loops of 2-3 letters at a time,
 * 4 teaches RTL joining forms for 2-form and 4-form base letters,
 * 5 teaches the 9 Begadkefat and extended Surayt variants,
 * 6 teaches the 7 Surayt Zow'e vowels rendered on a visible Bet carrier.
 */
export const SCRIPT_LESSONS: ScriptLessonDefinition[] = [
  {
    id: "script_01_letters_a",
    order: 1,
    titleNl: "Letters: Olaf – Zay",
    dashboardTitleNl: "Je eerste 7 letters",
    subtitleNl: "7 basisletters, korte rondes",
    roundMetaNl: "7 basisletters in 3 rondes",
    shortActivityNl: "Luister, herken en oefen je eerste letters",
    learningOutcomeNl: "Herken de eerste 7 Serto-letters en oefen hun uitspraak.",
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

export interface ScriptWritePrompt {
  id: string;
  itemId: string;
  itemType: "letter" | "vowel";
  sertoGlyph: string;
  contextualForm: SertoContextualForm;
  stage: WritingStage;
  titleNl: string;
  subtitleNl: string;
  audioUrl: string | null;
  audioAltUrl: string | null;
}

export type ScriptLessonStep =
  | { kind: "intro"; card: ScriptIntroCard }
  | { kind: "quiz"; question: AlphabetQuizQuestion }
  | { kind: "speak"; prompt: ScriptSpeakPrompt }
  | { kind: "write"; prompt: ScriptWritePrompt };

export interface ScriptLessonDeck {
  lesson: ScriptLessonDefinition;
  /** Set when the deck teaches one round of the lesson instead of the whole lesson. */
  round?: ScriptRoundDefinition;
  steps: ScriptLessonStep[];
  introCards: ScriptIntroCard[];
  questions: AlphabetQuizQuestion[];
  speakPrompts: ScriptSpeakPrompt[];
  writePrompts: ScriptWritePrompt[];
  totalQuizQuestions: number;
}

export type ScriptLessonVisualState = "completed" | "active" | "in_progress" | "upcoming";

export interface ScriptLessonStatusItem {
  lesson: ScriptLessonDefinition;
  state: ScriptLessonVisualState;
  bestScore: number | null;
  isLocked: boolean;
  /** All of them once the lesson itself is completed. */
  passedRoundNumbers: readonly number[];
}

export interface ScriptPhaseSummary {
  lessons: ScriptLessonStatusItem[];
  completedCount: number;
  totalCount: number;
  isCompleted: boolean;
  isSkipped: boolean;
  activeLesson: ScriptLessonDefinition | null;
  /** The first round that is not passed yet; null once every script lesson is done. */
  nextRound: ScriptRoundDefinition | null;
  phaseExamKey: string;
  phaseExamPassed: boolean;
  phaseExamBestScore: number | null;
  phaseExamPassedLevel: ExamLevel | null;
  phaseExamNeedsRemediation: boolean;
  isPhaseExamReady: boolean;
  isPhaseFullyPassed: boolean;
  /** The exam is always open; early means that script lessons are still left. */
  isPhaseExamEarly: boolean;
}

export function getNextScriptLesson(currentId: string): ScriptLessonDefinition | null {
  const idx = SCRIPT_LESSONS.findIndex((l) => l.id === currentId);
  if (idx < 0 || idx + 1 >= SCRIPT_LESSONS.length) return null;
  return SCRIPT_LESSONS[idx + 1];
}

export function resolveScriptPhaseSummary(
  progressMap: Record<string, ScriptLessonProgressEntry>,
  isSkipped: boolean,
  phaseExamResult: ExamResultRow | null = null,
  roundProgress: Record<string, ScriptLessonProgressEntry> = {}
): ScriptPhaseSummary {
  let completedCount = 0;
  let activeLesson: ScriptLessonDefinition | null = null;

  const items: ScriptLessonStatusItem[] = SCRIPT_LESSONS.map((lesson) => {
    const entry = progressMap[lesson.id];
    const isPassed = entry?.status === "completed";
    const passedRoundNumbers = getScriptRoundsOfLesson(lesson.id)
      .filter((round) => isPassed || roundProgress[round.key]?.status === "completed")
      .map((round) => round.number);

    if (isPassed) {
      completedCount += 1;
      return {
        lesson,
        state: "completed",
        bestScore: entry?.bestScore ?? 100,
        isLocked: false,
        passedRoundNumbers,
      };
    }

    if (!activeLesson) {
      activeLesson = lesson;
      return {
        lesson,
        state: "active",
        bestScore: entry?.bestScore ?? null,
        isLocked: false,
        passedRoundNumbers,
      };
    }

    const state: ScriptLessonVisualState = entry ? "in_progress" : "upcoming";
    return {
      lesson,
      state,
      bestScore: entry?.bestScore ?? null,
      isLocked: state === "upcoming" && !isSkipped,
      passedRoundNumbers,
    };
  });

  const passedNumbers = new Map(items.map((i) => [i.lesson.id, i.passedRoundNumbers]));
  const nextRound =
    SCRIPT_ROUNDS.find((r) => !passedNumbers.get(r.lessonId)?.includes(r.number)) ?? null;
  const isCompleted = completedCount === SCRIPT_LESSONS.length;
  const phaseExamPassed = Boolean(phaseExamResult?.passed);
  const phaseExamNeedsRemediation =
    !phaseExamPassed && !isSkipped && Boolean(phaseExamResult?.needsRemediation);
  const isPhaseExamReady = isCompleted && !phaseExamPassed && !isSkipped;
  const isPhaseFullyPassed = phaseExamPassed || isSkipped;
  const isPhaseExamEarly = !isPhaseFullyPassed && !isCompleted;

  return {
    lessons: items,
    completedCount,
    totalCount: SCRIPT_LESSONS.length,
    isCompleted,
    isSkipped,
    activeLesson,
    nextRound,
    phaseExamKey: SCRIPT_PHASE_EXAM_KEY,
    phaseExamPassed,
    phaseExamBestScore: phaseExamResult ? phaseExamResult.bestScore : null,
    phaseExamPassedLevel: phaseExamResult?.passedLevel ?? null,
    phaseExamNeedsRemediation,
    isPhaseExamReady,
    isPhaseFullyPassed,
    isPhaseExamEarly,
  };
}

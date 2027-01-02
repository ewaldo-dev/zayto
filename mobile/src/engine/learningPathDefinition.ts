export interface LearningPathPart {
  partNumber: number;
  titleNl: string;
  shortLabelNl: string;
  headerNl: string;
  phaseIds: readonly number[];
}

export interface LearningPhase {
  /** Part of the stored exam key, so it never changes. */
  id: number;
  /** The number on the screen. Part 1 (the script) is Fase 1. */
  displayNumber: number;
  title: string;
  promise: string;
  minOrder: number;
  maxOrder: number;
}

export const LEARNING_PHASES: readonly LearningPhase[] = [
  {
    id: 1,
    displayNumber: 2,
    title: "Eerste gesprekken",
    promise: "De belangrijkste losse kernwoorden: begroeten, familie, eten en thuis.",
    minOrder: 1,
    maxOrder: 4,
  },
  {
    id: 2,
    displayNumber: 3,
    title: "Eerste zinnen & praatjes",
    promise: "Combineer je kernwoorden tot echte zinnen over voorstellen, familie en klokkijken.",
    minOrder: 5,
    maxOrder: 8,
  },
  {
    id: 3,
    displayNumber: 4,
    title: "Dagelijks leven",
    promise: "Verdiep je alledaagse woordenschat: straat, diaspora, wonen, keuken en afspreken.",
    minOrder: 9,
    maxOrder: 14,
  },
  {
    id: 4,
    displayNumber: 5,
    title: "Lichaam, bellen & school",
    promise: "Leer kernwoorden voor het lichaam, bellen met familie, school, kalender en kleding.",
    minOrder: 15,
    maxOrder: 19,
  },
  {
    id: 5,
    displayNumber: 6,
    title: "Gesprekken & praktijk",
    promise:
      "Oefen zinnen bij de dokter, tijdens het leren, kleding kopen, dorpsbezoek en feesten.",
    minOrder: 20,
    maxOrder: 25,
  },
  {
    id: 6,
    displayNumber: 7,
    title: "Verdieping alledaags leven",
    promise: "Breid uit met planning, klachten, schoolvakken, kleding en vrije tijd.",
    minOrder: 26,
    maxOrder: 30,
  },
  {
    id: 7,
    displayNumber: 8,
    title: "Rijke gesprekken",
    promise: "Praat over gezondheid, studie, stijl en huwelijk.",
    minOrder: 31,
    maxOrder: 34,
  },
  {
    id: 8,
    displayNumber: 9,
    title: "Reizen & wereld",
    promise: "Reis naar Tur Abdin, praat over klimaat, studie en de diaspora.",
    minOrder: 35,
    maxOrder: 38,
  },
  {
    id: 9,
    displayNumber: 10,
    title: "Vloeiend spreken",
    promise: "Spreek vloeiend over verkeer, vrije tijd, eten, media en moderne communicatie.",
    minOrder: 39,
    maxOrder: 45,
  },
];

const LEARNING_PATH_PARTS: readonly LearningPathPart[] = [
  {
    partNumber: 2,
    titleNl: "Basiscursus",
    shortLabelNl: "Basis",
    headerNl: "DEEL 2: BASISCURSUS",
    phaseIds: [1, 2, 3, 4, 5, 6, 7],
  },
  {
    partNumber: 3,
    titleNl: "Verdieping",
    shortLabelNl: "Verdieping",
    headerNl: "DEEL 3: VERDIEPING",
    phaseIds: [8, 9],
  },
];

/** Story id to the chapter that opens it. The stories themselves do not know the path. */
const STORY_PLACEMENTS: Readonly<Record<string, string>> = {
  story_04_iqartho: "lesson_04c_familie_verdieping",
  story_06_bayto: "lesson_06b_wonen",
  "story_13_cedo-zcuro": "lesson_13_cedo-zcuro",
  story_15_spor: "lesson_15_spor",
  story_07_suqo: "lesson_07d_lichaam_verdieping",
  story_05_madrasto: "lesson_05d_school_verdieping",
  "story_11_jule-w-gawne": "lesson_11d_stijl",
  "story_16_tlobo-w-gworo": "lesson_16_tlobo-w-gworo",
  "story_17_mazlo-l-turabdin": "lesson_17_mazlo-l-turabdin",
  "story_19_me-turabdin-l-berlin": "lesson_19_me-turabdin-l-berlin",
  story_20_yulfono: "lesson_20_yulfono",
  "story_21_sohdutho-du-qloco": "lesson_21_sohdutho-du-qloco",
};

/**
 * How the script relates to the conversations (ADR-028): "first" teaches all letters before the
 * first chapter, "beside" teaches them next to the first chapters and shows Serto per word.
 */
export type ScriptTrack = "first" | "beside";

/** When a path with the script beside the conversations offers its script lessons. */
export interface ScriptSchedule {
  /** In lesson order; each one is due once the learner reaches chapter `fromOrder`. */
  lessons: readonly { lessonId: string; fromOrder: number }[];
  /** The script exam is due once the learner is past this chapter. */
  examAfterOrder: number;
}

/** The path that learners leave behind when this one goes live (ADR-029). */
export interface PreviousPath {
  /** Its chapters are parked at their old order plus this number, with `course_part` 0. */
  lessonOrderOffset: number;
  /** Its phases, in the old order. */
  phases: readonly Pick<LearningPhase, "id" | "minOrder" | "maxOrder">[];
}

/** Everything that the app knows about the order of the course after Part 1 (the script). */
export interface LearningPathDefinition {
  phases: readonly LearningPhase[];
  parts: readonly LearningPathPart[];
  storyPlacements: Readonly<Record<string, string>>;
  scriptTrack: ScriptTrack;
  /** Null when the script comes first. */
  scriptSchedule: ScriptSchedule | null;
  /** Null while there is nothing to move learners from: then no start point is read or stored. */
  previousPath: PreviousPath | null;
}

export const LEARNING_PATH: LearningPathDefinition = {
  phases: LEARNING_PHASES,
  parts: LEARNING_PATH_PARTS,
  storyPlacements: STORY_PLACEMENTS,
  scriptTrack: "first",
  scriptSchedule: null,
  previousPath: null,
};

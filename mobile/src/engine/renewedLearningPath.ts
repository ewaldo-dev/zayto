import {
  LEARNING_PHASES,
  type LearningPathDefinition,
  type LearningPathPart,
  type LearningPhase,
} from "./learningPathDefinition";

/** The app follows this path once this chapter is in its database (ADR-029). */
export const FIRST_RENEWED_CHAPTER_ID = "lesson_p01_hallo-en-bedankt";

/** Keeps the exam keys of these phases apart from those of the previous path. */
const PHASE_ID_OFFSET = 100;

/** Title, promise, and last chapter. Each phase starts after the one before it. */
const PHASES: readonly (readonly [title: string, promise: string, lastChapter: number])[] = [
  ["Wie ben jij?", "Groet iemand, stel jezelf voor en vertel over je familie.", 5],
  ["Familie en tafel", "Tel, zeg wat je wilt en praat mee aan tafel.", 10],
  ["Thuis en op de markt", "Vertel over je huis, kook mee en vraag wat iets kost.", 14],
  ["Dag en week", "Zeg hoe laat het is en vertel over je dag, je week en je kleren.", 18],
  ["Onder de mensen", "Leer in de klas, vraag de weg, maak een afspraak en praat over werk.", 22],
  ["Gisteren", "Vertel wat er was, wat je deed en waar je heen ging.", 26],
  ["Het jaar rond", "Praat over data, seizoenen, feesten en het dorp.", 30],
  ["Lichaam en gezondheid", "Zeg hoe je je voelt, wat pijn doet en hoe je beweegt.", 34],
  ["Mensen om je heen", "Zoek een huis, kies kleding, geef complimenten en vier een bruiloft.", 38],
  ["Leren en werken", "Praat over school, studie en een baan.", 41],
  ["Onderweg", "Reis naar Tur Abdin en red je in het verkeer.", 46],
  ["Van Tur Abdin naar hier", "Vertel over vertrek, een nieuw begin en de gemeenschap.", 49],
  ["De wereld", "Praat over het klimaat, de natuur, het nieuws en berichten.", 53],
  ["Cultuur en verhalen", "Kook, geniet van muziek en lees korte verhalen.", 57],
];

const PARTS: readonly (readonly [title: string, lastPhase: number])[] = [
  ["Eerste gesprekken", 2],
  ["Dagelijks leven", 5],
  ["Vertellen", 8],
  ["Verdieping", 11],
  ["Gevorderd", 14],
];

const phases: readonly LearningPhase[] = PHASES.map(([title, promise, maxOrder], index) => ({
  id: PHASE_ID_OFFSET + index + 1,
  displayNumber: index + 1,
  title,
  promise,
  minOrder: (PHASES[index - 1]?.[2] ?? 0) + 1,
  maxOrder,
}));

const parts: readonly LearningPathPart[] = PARTS.map(([titleNl, lastPhase], index) => ({
  partNumber: index + 1,
  titleNl,
  shortLabelNl: titleNl,
  headerNl: `DEEL ${index + 1}: ${titleNl.toUpperCase()}`,
  phaseIds: phases.slice(PARTS[index - 1]?.[1] ?? 0, lastPhase).map((phase) => phase.id),
}));

/** The path of 57 chapters, with the script beside the conversations (ADR-028, ADR-029). */
export const RENEWED_LEARNING_PATH: LearningPathDefinition = {
  phases,
  parts,
  storyPlacements: {
    story_05_madrasto: "lesson_p19_in-de-klas",
    story_04_iqartho: "lesson_p22_werk-en-beroepen",
    "story_13_cedo-zcuro": "lesson_p29_feesten",
    story_07_suqo: "lesson_p33_bij-de-dokter",
    story_15_spor: "lesson_p34_sport-en-bewegen",
    story_06_bayto: "lesson_p35_een-huis-zoeken",
    "story_11_jule-w-gawne": "lesson_p36_kleding-kiezen",
    "story_16_tlobo-w-gworo": "lesson_p38_liefde-en-trouwen",
    story_20_yulfono: "lesson_p40_studeren",
    "story_17_mazlo-l-turabdin": "lesson_p42_reis-naar-tur-abdin",
    "story_21_sohdutho-du-qloco": "lesson_p45_in-het-verkeer",
    "story_19_me-turabdin-l-berlin": "lesson_p48_een-nieuw-begin",
  },
  scriptTrack: "beside",
  scriptSchedule: {
    roundsPerChapter: [2, 2, 2, 2, 2, 2, 2, 1, 1, 1],
    examAfterOrder: 10,
  },
  previousPath: { lessonOrderOffset: 100, phases: LEARNING_PHASES },
};

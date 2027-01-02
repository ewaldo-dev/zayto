import type { ScriptTrack } from "./learningPathDefinition";
import { getFirstCurriculumPartLabelNl, getLearningPath } from "./learningPathMeta";

/** Every learner-facing phrase about the script and its exam that depends on the path. */
export interface ScriptWording {
  /** A heading or a card. */
  examTitleNl: string;
  /** Without an article, before a word like "gehaald". */
  examShortNl: string;
  /** Inside a sentence. */
  examInSentenceNl: string;
  /** As the subject that opens a sentence. */
  examSubjectNl: string;
  /** On a button, after "Start". */
  examAfterStartNl: string;
  examStartCtaNl: string;
  /** Why an early start is possible. Null where the words for every phase exam fit. */
  examEarlyIntroNl: string | null;
  partTitleNl: string;
  partAnchorTitleNl: string;
  /** Null when the script has no phase of its own. */
  phaseLabelNl: string | null;
  /** "Verder met ...", "Start met ...". */
  partAfterMetNl: string;
  beginAtPartNl: string;
  continueInPartNl: string;
  practisePartAnywayNl: string;
  /** In a header, with the count as "2/6". */
  describeLessonsDoneNl: (countNl: string) => string;
  /** What passing the exam gives, after "Gehaald: ". `skippedNl` is what it skips. */
  describePassNl: (skippedNl: string) => string;
  chaptersAreOpenNl: string;
  chaptersStayOpenNl: string;
  stopKeepsOpenNl: string;
  afterPassCtaNl: string;
  nextStopStatusNl: string;
  /** Why a chapter is closed. Null when the script never closes one. */
  chapterLockNl: string | null;
  proveScriptNl: string;
  examCardSubtitleNl: string;
}

function buildScriptFirstWording(): ScriptWording {
  const nextPartNl = getFirstCurriculumPartLabelNl();
  return {
    examTitleNl: "Fasetoets 1: Het schrift",
    examShortNl: "Fasetoets 1",
    examInSentenceNl: "Fasetoets 1",
    examSubjectNl: "Fasetoets 1: Het schrift",
    examAfterStartNl: "Fasetoets 1: Het schrift",
    examStartCtaNl: "Start fasetoets",
    examEarlyIntroNl: null,
    partTitleNl: "Deel 1: Het schrift",
    partAnchorTitleNl: "Het schrift (Deel 1)",
    phaseLabelNl: "Fase 1",
    partAfterMetNl: "Deel 1",
    beginAtPartNl: "Je begint bij Deel 1: Het schrift.",
    continueInPartNl: "Je gaat verder in Deel 1: Het schrift.",
    practisePartAnywayNl: "Deel 1 toch oefenen",
    describeLessonsDoneNl: (countNl) => `Deel 1: ${countNl} lessen voor Fasetoets 1`,
    describePassNl: (skippedNl) => `${nextPartNl} gaat open en je slaat ${skippedNl} over`,
    chaptersAreOpenNl: `${nextPartNl} is al open`,
    chaptersStayOpenNl: `${nextPartNl} blijft open`,
    stopKeepsOpenNl: `blijft ${nextPartNl} open`,
    afterPassCtaNl: `Start met ${nextPartNl}`,
    nextStopStatusNl: "Hier begin je",
    chapterLockNl: `Haal eerst Fasetoets 1 (Het schrift) om ${nextPartNl} vrij te spelen.`,
    proveScriptNl: `Bewijs je schriftbeheersing op 4 pijlers en ontgrendel ${nextPartNl}.`,
    examCardSubtitleNl: `20 vragen, 4 pijlers → Ontgrendel ${nextPartNl}`,
  };
}

/** The chapters are open from the start, so the exam unlocks nothing and has no part number. */
const SCRIPT_BESIDE_WORDING: ScriptWording = {
  examTitleNl: "Schrifttoets",
  examShortNl: "Schrifttoets",
  examInSentenceNl: "de schrifttoets",
  examSubjectNl: "De schrifttoets",
  examAfterStartNl: "de schrifttoets",
  examStartCtaNl: "Start de schrifttoets",
  examEarlyIntroNl:
    "Je hebt nog niet alle schriftlessen gedaan. Ken je de letters al, dan kun je de toets nu doen.",
  partTitleNl: "Het schrift",
  partAnchorTitleNl: "Het schrift",
  phaseLabelNl: null,
  partAfterMetNl: "het schrift",
  beginAtPartNl: "Je begint bij het schrift.",
  continueInPartNl: "Je gaat verder met het schrift.",
  practisePartAnywayNl: "Het schrift toch oefenen",
  describeLessonsDoneNl: (countNl) => `${countNl} schriftlessen voor de schrifttoets`,
  describePassNl: (skippedNl) => `je slaat ${skippedNl} over en leest voortaan ook Serto`,
  chaptersAreOpenNl: "Je hoofdstukken zijn al open",
  chaptersStayOpenNl: "Je hoofdstukken blijven open",
  stopKeepsOpenNl: "blijven je hoofdstukken open",
  afterPassCtaNl: "Verder met je hoofdstukken",
  nextStopStatusNl: "Hier ga je verder",
  chapterLockNl: null,
  proveScriptNl: "Bewijs je schriftbeheersing op 4 pijlers.",
  examCardSubtitleNl: "20 vragen, 4 pijlers",
};

const WORDING_BY_TRACK: Record<ScriptTrack, () => ScriptWording> = {
  first: buildScriptFirstWording,
  beside: () => SCRIPT_BESIDE_WORDING,
};

/** Read it while rendering or building a text, never once while a module loads. */
export function getScriptWording(): ScriptWording {
  return WORDING_BY_TRACK[getLearningPath().scriptTrack]();
}

/** For a text after a colon: "Je hoofdstukken" becomes "je hoofdstukken", "Deel 2" stays. */
export function toMidSentenceScriptNl(textNl: string): string {
  return textNl.replace(/^Je /, "je ");
}

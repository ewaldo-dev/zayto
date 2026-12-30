import type { ScriptLessonStep } from "../engine/scriptCurriculum";
import { AlphabetLetterItem } from "../../../core/db/repositories";

export interface LetterJoiningFormCard {
  key: "isolated" | "initial" | "medial" | "final" | "isolated_initial" | "medial_final";
  labelNl: string;
  shortLabelNl: string;
  stageBadgeNl: string;
  stepNumber: number;
  glyphSerto: string;
  contextSerto: string;
  contextCaptionNl: string;
  breaksAfter: boolean;
  connectsRight: boolean;
  connectsLeft: boolean;
  positionBars: boolean[];
  neighborSound: string;
}

export interface LetterJoiningModel {
  isRightOnly: boolean;
  introExplanationNl: string;
  ruleSummaryNl: string;
  cards: LetterJoiningFormCard[];
}

const ZWJ = "\u200D";

export const JOINING_CONCEPT_EXPLANATION_NL =
  "In Serto zitten letters aan elkaar vast. Daardoor verandert de vorm per plek in het woord.";

/**
 * Deterministically builds clean, unbroken Serto joining forms in natural Dutch
 * learning order (1 -> 2 for right-only letters, 1 -> 2 -> 3 -> 4 for dual-joining).
 * Context strings are rendered unbroken so Android HarfBuzz cursive shaping stays intact.
 */
export function buildLetterJoiningForms(
  letter: Pick<AlphabetLetterItem, "sertoIsolated" | "joiningType">
): LetterJoiningModel {
  const glyph = letter.sertoIsolated.trim();
  const isRightOnly = letter.joiningType === "right_only";
  const usesMimNeighbor = glyph.startsWith("ܒ");
  const neighbor = usesMimNeighbor ? "ܡ" : "ܒ";
  const neighborSound = usesMimNeighbor ? "m" : "b";

  if (isRightOnly) {
    return {
      isRightOnly: true,
      introExplanationNl: JOINING_CONCEPT_EXPLANATION_NL,
      ruleSummaryNl:
        "Deze letter sluit alleen aan op de vorige letter (rechts) en laat los voor de volgende letter (links).",
      cards: [
        {
          key: "isolated_initial",
          labelNl: "Los / begin",
          shortLabelNl: "Los / begin",
          stageBadgeNl: "Losse en beginvorm",
          stepNumber: 1,
          glyphSerto: glyph,
          contextSerto: `${glyph}${neighbor}`,
          contextCaptionNl: "Begint rechts, laat links los",
          breaksAfter: true,
          connectsRight: false,
          connectsLeft: false,
          positionBars: [false, true],
          neighborSound,
        },
        {
          key: "medial_final",
          labelNl: "Midden / einde",
          shortLabelNl: "Midden / einde",
          stageBadgeNl: "Midden- en eindvorm",
          stepNumber: 2,
          glyphSerto: `${ZWJ}${glyph}`,
          contextSerto: `${neighbor}${glyph}${neighbor}`,
          contextCaptionNl: "Sluit rechts aan, laat links los",
          breaksAfter: true,
          connectsRight: true,
          connectsLeft: false,
          positionBars: [false, true, false],
          neighborSound,
        },
      ],
    };
  }

  return {
    isRightOnly: false,
    introExplanationNl: JOINING_CONCEPT_EXPLANATION_NL,
    ruleSummaryNl:
      "Deze letter verbindt aan beide kanten: met de vorige letter (rechts) en de volgende letter (links).",
    cards: [
      {
        key: "isolated",
        labelNl: "Los",
        shortLabelNl: "Los",
        stageBadgeNl: "Losse vorm",
        stepNumber: 1,
        glyphSerto: glyph,
        contextSerto: glyph,
        contextCaptionNl: "Alleenstaande basisvorm",
        breaksAfter: false,
        connectsRight: false,
        connectsLeft: false,
        positionBars: [true],
        neighborSound,
      },
      {
        key: "initial",
        labelNl: "Begin (rechts)",
        shortLabelNl: "Begin",
        stageBadgeNl: "Beginvorm",
        stepNumber: 2,
        glyphSerto: `${glyph}${ZWJ}`,
        contextSerto: `${glyph}${neighbor}`,
        contextCaptionNl: "Verbindt naar links",
        breaksAfter: false,
        connectsRight: false,
        connectsLeft: true,
        positionBars: [false, true],
        neighborSound,
      },
      {
        key: "medial",
        labelNl: "Midden",
        shortLabelNl: "Midden",
        stageBadgeNl: "Middenvorm",
        stepNumber: 3,
        glyphSerto: `${ZWJ}${glyph}${ZWJ}`,
        contextSerto: `${neighbor}${glyph}${neighbor}`,
        contextCaptionNl: "Verbindt beide kanten",
        breaksAfter: false,
        connectsRight: true,
        connectsLeft: true,
        positionBars: [false, true, false],
        neighborSound,
      },
      {
        key: "final",
        labelNl: "Einde (links)",
        shortLabelNl: "Einde",
        stageBadgeNl: "Eindvorm",
        stepNumber: 4,
        glyphSerto: `${ZWJ}${glyph}`,
        contextSerto: `${neighbor}${glyph}`,
        contextCaptionNl: "Sluit rechts aan",
        breaksAfter: false,
        connectsRight: true,
        connectsLeft: false,
        positionBars: [true, false],
        neighborSound,
      },
    ],
  };
}

export interface JoiningIntroCtaState {
  nextUnvisitedIndex: number;
  isJoiningStep: boolean;
  ctaLabel: string;
}

/**
 * Resolves the primary bottom CTA label and auto-step target for Lesson 4 joining-form cards.
 * Steps through every unvisited joining form first (preserving thumb muscle memory), then
 * hands control back to standard lesson progression ("Volgende" or "Oefen nu").
 */
export function resolveJoiningIntroCta(params: {
  hasForms: boolean;
  joiningType?: "dual" | "right_only";
  visitedIndices: readonly number[];
  nextStepIsQuiz: boolean;
}): JoiningIntroCtaState {
  const labels = params.hasForms
    ? params.joiningType === "right_only"
      ? ["los / begin", "midden / einde"]
      : ["los", "begin", "midden", "einde"]
    : [];
  const nextUnvisitedIndex = labels.findIndex((_, idx) => !params.visitedIndices.includes(idx));
  if (nextUnvisitedIndex >= 0) {
    return {
      nextUnvisitedIndex,
      isJoiningStep: true,
      ctaLabel: `Bekijk ${labels[nextUnvisitedIndex]}`,
    };
  }
  return {
    nextUnvisitedIndex: -1,
    isJoiningStep: false,
    ctaLabel: params.nextStepIsQuiz ? "Oefen nu" : "Volgende",
  };
}

export type JoiningStepBackAction =
  | { kind: "none" }
  | { kind: "prev_form"; nextJoiningIndex: number }
  | { kind: "prev_step"; nextJoiningIndex: number; visitedIndices: number[] };

/**
 * Resolves the symmetric backward navigation action for intro cards.
 * Steps to the previous joining form within the current letter first; only when at
 * index 0 does it move back to the previous intro card (landing on its final form).
 */
export function resolveJoiningStepBack(params: {
  isJoiningIntro: boolean;
  joiningIndex: number;
  hasPrevIntroStep: boolean;
  prevStepFormCount: number;
}): JoiningStepBackAction {
  if (params.isJoiningIntro && params.joiningIndex > 0) {
    return { kind: "prev_form", nextJoiningIndex: params.joiningIndex - 1 };
  }
  if (!params.hasPrevIntroStep) {
    return { kind: "none" };
  }
  if (params.prevStepFormCount > 0) {
    return {
      kind: "prev_step",
      nextJoiningIndex: params.prevStepFormCount - 1,
      visitedIndices: Array.from({ length: params.prevStepFormCount }, (_, i) => i),
    };
  }
  return { kind: "prev_step", nextJoiningIndex: 0, visitedIndices: [0] };
}

/** Combines the back action and the main button of an intro step, form by form. */
export function resolveIntroNavigation(params: {
  activeStep: ScriptLessonStep | null;
  prevStep: ScriptLessonStep | null;
  nextStep: ScriptLessonStep | null;
  joiningIndex: number;
  visitedJoiningIndices: number[];
}): { stepBackAction: JoiningStepBackAction; joiningCta: JoiningIntroCtaState } {
  const { activeStep, prevStep, nextStep, joiningIndex, visitedJoiningIndices } = params;
  const isJoiningIntro = Boolean(activeStep?.kind === "intro" && activeStep.card.forms);
  const prevStepFormCount =
    prevStep?.kind === "intro" && prevStep.card.forms
      ? prevStep.card.joiningType === "right_only"
        ? 2
        : 4
      : 0;
  return {
    stepBackAction: resolveJoiningStepBack({
      isJoiningIntro,
      joiningIndex,
      hasPrevIntroStep: prevStep?.kind === "intro",
      prevStepFormCount,
    }),
    joiningCta: resolveJoiningIntroCta({
      hasForms: isJoiningIntro,
      joiningType: activeStep?.kind === "intro" ? activeStep.card.joiningType : undefined,
      visitedIndices: visitedJoiningIndices,
      nextStepIsQuiz: nextStep?.kind === "quiz",
    }),
  };
}

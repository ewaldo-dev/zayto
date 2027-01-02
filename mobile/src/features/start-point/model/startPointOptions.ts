import { getLearningPath } from "../../../engine/learningPathMeta";
import type { LearningStartPoint } from "../../../engine/startPointModel";

export const START_POINT_SAVE_ERROR_NL = "Opslaan is niet gelukt. Probeer het opnieuw.";

export interface StartPointOption {
  /** Id of the phase that the learner starts with. */
  phase: number;
  titleNl: string;
  subtitleNl: string;
}

export interface StartPointDescription {
  partNl: string;
  chapterNl: string;
  reasonNl: string;
  settingsNl: string;
}

/** A start point for a screen that finds none: the beginning, without storing it. */
export function getFirstStartPoint(): LearningStartPoint {
  const { id } = getLearningPath().phases[0];
  return { phase: id, advice: id, origin: "onboarding", noticePending: false };
}

function describePhase(phaseId: number): { partNl: string; chapterInSentenceNl: string } {
  const { parts, phases } = getLearningPath();
  const part = parts.find((p) => p.phaseIds.includes(phaseId)) ?? parts[0];
  const phase = phases.find((p) => p.id === phaseId) ?? phases[0];
  return {
    partNl: `Deel ${part.partNumber}: ${part.titleNl}`,
    chapterInSentenceNl: `vanaf hoofdstuk ${phase.minOrder}`,
  };
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The start of every part plus the advice, in path order. */
export function buildStartPointOptions({ advice }: LearningStartPoint): StartPointOption[] {
  const { parts, phases } = getLearningPath();
  const choices = new Set([...parts.map((part) => part.phaseIds[0]), advice]);
  return phases
    .filter((phase) => choices.has(phase.id))
    .map(({ id }) => {
      const { partNl, chapterInSentenceNl } = describePhase(id);
      return {
        phase: id,
        titleNl: partNl,
        subtitleNl:
          id === advice ? `Ons advies: ${chapterInSentenceNl}` : capitalize(chapterInSentenceNl),
      };
    });
}

function describeReason({ phase, advice }: LearningStartPoint): string {
  const phaseIds = getLearningPath().phases.map((p) => p.id);
  const keepsWordsNl = "Woorden die je al kent, tellen mee.";
  if (phase === advice) {
    return phase === phaseIds[0] ? keepsWordsNl : "Ons advies op basis van je voortgang.";
  }
  const isLater = phaseIds.indexOf(phase) > phaseIds.indexOf(advice);
  return `Door jou gekozen. ${isLater ? "Alles hiervoor blijft open." : keepsWordsNl}`;
}

export function describeStartPoint(startPoint: LearningStartPoint): StartPointDescription {
  const { partNl, chapterInSentenceNl } = describePhase(startPoint.phase);
  return {
    partNl,
    chapterNl: capitalize(chapterInSentenceNl),
    reasonNl: describeReason(startPoint),
    settingsNl: `${partNl}, ${chapterInSentenceNl}`,
  };
}

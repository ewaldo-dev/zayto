import type { MasteryStatus } from "../../engine/srsMastery";

const LABELS_NL: Record<MasteryStatus, string> = {
  new: "Nieuw",
  learning: "Aan het oefenen",
  review: "In opbouw",
  almost_mastered: "Bijna beheerst",
  mastered: "Beheerst",
};

export interface MasteryStep {
  status: MasteryStatus;
  labelNl: string;
  explanationNl: string;
}

function buildStep(status: MasteryStatus, explanationNl: string): MasteryStep {
  return { status, labelNl: LABELS_NL[status], explanationNl };
}

/** Every step in growth order. The numbers in the copy follow `srsItemPolicy.ts`. */
export const MASTERY_STEPS: readonly MasteryStep[] = [
  buildStep("new", "Nog niet geleerd."),
  buildStep("learning", "Je bent net begonnen, of pakt het na een fout weer op."),
  buildStep("review", "Je hebt het vaker goed. Je ziet het steeds minder vaak terug."),
  buildStep(
    "almost_mastered",
    "Je onthoudt het goed, maar hebt het nog niet op genoeg manieren geoefend."
  ),
  buildStep(
    "mastered",
    "Je onthoudt het naar schatting minstens 3 weken en had het goed in 3 vaardigheden, " +
      "zoals lezen, luisteren en betekenis."
  ),
];

export const MASTERY_INFO_FOOTER_NL =
  "Voor letters gelden 2 vaardigheden, voor varianten en klinkers 1. Een stap kan teruggaan " +
  "na een fout of een lange pauze. Met herhalen groeit hij weer.";

export function getMasteryLabelNl(status: MasteryStatus): string {
  return LABELS_NL[status];
}

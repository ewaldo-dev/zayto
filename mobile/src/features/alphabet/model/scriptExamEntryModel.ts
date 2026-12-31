import type { ScriptPhaseSummary } from "../engine/scriptCurriculum";
import {
  SCRIPT_EXAM_PILLAR_PASS_PCT,
  SCRIPT_PHASE_EXAM_QUESTIONS,
  SCRIPT_PHASE_EXAM_TIME_LIMIT_SEC,
  SCRIPT_PLACEMENT_EXAM_QUESTIONS,
  SCRIPT_PLACEMENT_EXAM_TIME_LIMIT_SEC,
  SCRIPT_PLACEMENT_PILLAR_PASS_PCT,
  type ScriptExamMode,
} from "../engine/scriptExamEngine";

export interface ScriptExamEntry {
  screen: "exam" | "early_start" | "repeat_start";
  mode: ScriptExamMode;
}

/**
 * Learners see one Fasetoets 1; the progress picks its version. Only the short version ("phase")
 * is ever stored, so an open session always resumes there, also when it has expired.
 */
export function resolveScriptExamEntry(
  summary: ScriptPhaseSummary,
  hasRestorableSession: boolean
): ScriptExamEntry {
  if (hasRestorableSession || summary.phaseExamNeedsRemediation) {
    return { screen: "exam", mode: "phase" };
  }
  if (summary.isPhaseFullyPassed) return { screen: "repeat_start", mode: "phase" };
  return summary.isCompleted
    ? { screen: "exam", mode: "phase" }
    : { screen: "early_start", mode: "placement" };
}

export function buildScriptEarlyOutcomesNl(summary: ScriptPhaseSummary): [string, string, string] {
  const lessonsLeft = summary.totalCount - summary.completedCount;
  const skippedNl =
    summary.completedCount === 0
      ? "het schrift"
      : lessonsLeft === 1
        ? "de laatste schriftles"
        : `de overige ${lessonsLeft} schriftlessen`;
  return [
    `${SCRIPT_PLACEMENT_EXAM_QUESTIONS} vragen in ${SCRIPT_PLACEMENT_EXAM_TIME_LIMIT_SEC / 60} minuten`,
    `Gehaald: Deel 2 gaat open en je slaat ${skippedNl} over`,
    "Niet gehaald: wat je al kunt, wordt afgevinkt",
  ];
}

/** Progress from before exam results existed is skipped without a score. */
export function buildScriptRepeatCopyNl(summary: ScriptPhaseSummary): {
  introNl: string;
  outcomesNl: [string, string, string];
} {
  const durationNl = `${SCRIPT_PHASE_EXAM_QUESTIONS} vragen in ${SCRIPT_PHASE_EXAM_TIME_LIMIT_SEC / 60} minuten`;
  if (!summary.phaseExamPassed || summary.phaseExamBestScore === null) {
    return {
      introNl: "Je hebt het schrift al overgeslagen. Je kunt Fasetoets 1 doen om te oefenen.",
      outcomesNl: [
        durationNl,
        "Deel 2 is al open",
        "Niet gehaald: Deel 2 blijft open en je fouten komen terug in de herhaling",
      ],
    };
  }
  return {
    introNl: "Je hebt Fasetoets 1 al gehaald. Je kunt hem opnieuw doen om te oefenen.",
    outcomesNl: [
      durationNl,
      `Je beste score is ${summary.phaseExamBestScore}%`,
      "Niet gehaald: Deel 2 blijft open en je fouten komen terug in de herhaling",
    ],
  };
}

export function buildScriptExamResultCopyNl(result: {
  mode: ScriptExamMode;
  passed: boolean;
  /** Part 2 was already open before this attempt. */
  isRepeat: boolean;
  hasCredit: boolean;
  areAllLessonsDone: boolean;
}): { titleNl: string; subtitleNl: string } {
  if (result.passed) {
    return {
      titleNl: "Fasetoets 1 gehaald",
      subtitleNl: result.isRepeat
        ? "Je hebt Fasetoets 1 opnieuw gehaald."
        : "Deel 2: Basiscursus is nu voor je ontgrendeld.",
    };
  }
  if (result.isRepeat) {
    return {
      titleNl: "Deze keer niet gehaald",
      subtitleNl: "Deel 2 blijft open. Je fouten komen terug in de herhaling.",
    };
  }
  const titleNl = "Fasetoets 1 nog niet gehaald";
  if (result.mode === "placement" && result.hasCredit) {
    return {
      titleNl,
      subtitleNl: result.areAllLessonsDone
        ? "Alle schriftlessen zijn afgevinkt. Haal Fasetoets 1 om Deel 2 te openen."
        : "Wat je al kunt, is afgevinkt. Doe de rest in Deel 1.",
    };
  }
  const pillarMin =
    result.mode === "placement" ? SCRIPT_PLACEMENT_PILLAR_PASS_PCT : SCRIPT_EXAM_PILLAR_PASS_PCT;
  return {
    titleNl,
    subtitleNl: `Voor slagen is minimaal 80% totaal én ${pillarMin}% op elke pijler vereist.`,
  };
}

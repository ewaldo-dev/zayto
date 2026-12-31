import {
  type ExamLevel,
  formatBestScoreNl,
  formatExamEffortNl,
} from "../../../core/config/examLevelOptions";
import { formatChapterCountsNl } from "../../../engine/chapterCountsFormatter";
import type { ScriptPhaseSummary } from "../engine/scriptCurriculum";
import {
  SCRIPT_PHASE_EXAM_QUESTIONS,
  SCRIPT_PHASE_EXAM_TIME_LIMIT_SEC,
  SCRIPT_PLACEMENT_EXAM_QUESTIONS,
  SCRIPT_PLACEMENT_EXAM_TIME_LIMIT_SEC,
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

export function buildScriptEarlyOutcomesNl(
  summary: ScriptPhaseSummary,
  level: ExamLevel
): [string, string, string] {
  const lessonsLeft = summary.totalCount - summary.completedCount;
  const skippedNl =
    summary.completedCount === 0
      ? "het schrift"
      : lessonsLeft === 1
        ? "de laatste schriftles"
        : `de overige ${lessonsLeft} schriftlessen`;
  return [
    formatExamEffortNl(
      level,
      SCRIPT_PLACEMENT_EXAM_QUESTIONS,
      SCRIPT_PLACEMENT_EXAM_TIME_LIMIT_SEC
    ),
    `Gehaald: Deel 2 gaat open en je slaat ${skippedNl} over`,
    "Niet gehaald: wat je al kunt, wordt afgevinkt",
  ];
}

/** Progress from before exam results existed is skipped without a score. */
export function buildScriptRepeatCopyNl(
  summary: ScriptPhaseSummary,
  level: ExamLevel
): {
  introNl: string;
  outcomesNl: [string, string, string];
} {
  const effortNl = formatExamEffortNl(
    level,
    SCRIPT_PHASE_EXAM_QUESTIONS,
    SCRIPT_PHASE_EXAM_TIME_LIMIT_SEC
  );
  if (!summary.phaseExamPassed || summary.phaseExamBestScore === null) {
    return {
      introNl: "Je hebt het schrift al overgeslagen. Je kunt Fasetoets 1 doen om te oefenen.",
      outcomesNl: [
        effortNl,
        "Deel 2 is al open",
        "Niet gehaald: Deel 2 blijft open en je fouten komen terug in de herhaling",
      ],
    };
  }
  return {
    introNl: "Je hebt Fasetoets 1 al gehaald. Je kunt hem opnieuw doen om te oefenen.",
    outcomesNl: [
      effortNl,
      formatBestScoreNl(summary.phaseExamBestScore, summary.phaseExamPassedLevel),
      "Niet gehaald: Deel 2 blijft open en je fouten komen terug in de herhaling",
    ],
  };
}

interface ScriptExamResult {
  mode: ScriptExamMode;
  passed: boolean;
  /** Part 2 was already open before this attempt. */
  isRepeat: boolean;
  /** Stopped before the last question; a banner on the result names the reason. */
  isAborted: boolean;
  /** Before this attempt, so without the lessons that it ticked off. */
  lessonsDoneBefore: number;
  lessonsTotal: number;
  /** False explains the failure by the total, also when a section was too low as well. */
  isTotalEnough: boolean;
  /** Lessons ticked off, which has its own bar and says nothing about why it failed. */
  hasCredit: boolean;
  areAllLessonsDone: boolean;
}

function buildPassedSubtitleNl(result: ScriptExamResult): string {
  if (result.isRepeat) return "Je hebt Fasetoets 1 opnieuw gehaald.";
  return result.lessonsDoneBefore < result.lessonsTotal
    ? "Je kunt al Serto lezen."
    : "Je kunt nu Serto lezen.";
}

function buildFailedSubtitleNl(result: ScriptExamResult): string {
  if (result.mode === "phase") return "Oefen eerst je fouten. Daarna kun je de toets opnieuw doen.";
  if (result.areAllLessonsDone) {
    return "Alle schriftlessen zijn afgevinkt. Haal Fasetoets 1 om Deel 2 te openen.";
  }
  const startNl =
    result.lessonsDoneBefore > 0
      ? "Je gaat verder in Deel 1: Het schrift"
      : "Je begint bij Deel 1: Het schrift";
  const reasonNl = result.isAborted
    ? ""
    : result.isTotalEnough
      ? ", omdat nog niet elk onderdeel goed genoeg ging"
      : ", omdat je nog niet genoeg vragen goed had";
  const creditNl = result.hasCredit ? " Wat je al kunt, is afgevinkt." : "";
  return `${startNl}${reasonNl}.${creditNl}`;
}

export function buildScriptExamResultCopyNl(result: ScriptExamResult): {
  titleNl: string;
  subtitleNl: string;
} {
  if (result.passed) {
    return { titleNl: "Fasetoets 1 gehaald", subtitleNl: buildPassedSubtitleNl(result) };
  }
  if (result.isRepeat) {
    return {
      titleNl: "Deze keer niet gehaald",
      subtitleNl: "Deel 2 blijft open. Je fouten komen terug in de herhaling.",
    };
  }
  return { titleNl: "Fasetoets 1 nog niet gehaald", subtitleNl: buildFailedSubtitleNl(result) };
}

/** What passing Fasetoets 1 did to Part 1, for the eye and as one screen reader label. */
export function buildScriptRouteCopyNl(
  lessonsDone: number,
  lessonsTotal: number
): { isSkipped: boolean; partOneStatusNl: string; accessibilityLabelNl: string } {
  const toLabelNl = (statusNl: string) =>
    `Deel 1: Het schrift, ${statusNl}. Deel 2: Basiscursus, hier begin je.`;
  const skippedChapters = Math.max(0, lessonsTotal - lessonsDone);
  if (skippedChapters === 0) {
    return {
      isSkipped: false,
      partOneStatusNl: "Afgerond",
      accessibilityLabelNl: toLabelNl("afgerond"),
    };
  }
  const countsNl =
    lessonsDone > 0
      ? formatChapterCountsNl({ passedChapters: lessonsDone, skippedChapters, resumedChapters: 0 })
      : null;
  return {
    isSkipped: true,
    partOneStatusNl: `${countsNl ?? "Overgeslagen"} (blijft in het leerpad)`,
    accessibilityLabelNl: toLabelNl(`${countsNl ?? "overgeslagen"}, blijft in het leerpad`),
  };
}

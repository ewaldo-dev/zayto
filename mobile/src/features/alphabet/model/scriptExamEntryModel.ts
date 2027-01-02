import {
  getRequiredCorrect,
  type ExamLevel,
  formatBestScoreNl,
  formatExamEffortNl,
} from "../../../core/config/examLevelOptions";
import { formatChapterCountsNl } from "../../../engine/chapterCountsFormatter";
import { getFirstCurriculumPartLabelNl, getLearningPath } from "../../../engine/learningPathMeta";
import {
  buildExamScoreRows,
  type ExamScoreRow,
  formatScoreNl,
} from "../../exam/model/examResultModel";
import type { ScriptPhaseSummary } from "../engine/scriptCurriculum";
import {
  SCRIPT_PHASE_EXAM_QUESTIONS,
  SCRIPT_PHASE_EXAM_TIME_LIMIT_SEC,
  SCRIPT_PLACEMENT_EXAM_QUESTIONS,
  SCRIPT_PLACEMENT_EXAM_TIME_LIMIT_SEC,
  SCRIPT_PILLAR_LESSON_IDS,
  type ScriptExamEvaluation,
  type ScriptExamMode,
} from "../engine/scriptExamEngine";
import { getScriptWording, toMidSentenceScriptNl } from "../../../engine/scriptWording";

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
    `Gehaald: ${getScriptWording().describePassNl(skippedNl)}`,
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
  const wording = getScriptWording();
  const failedNl = `Niet gehaald: ${toMidSentenceScriptNl(wording.chaptersStayOpenNl)} en je fouten komen terug in de herhaling`;
  if (!summary.phaseExamPassed || summary.phaseExamBestScore === null) {
    return {
      introNl: `Je hebt het schrift al overgeslagen. Je kunt ${wording.examInSentenceNl} doen om te oefenen.`,
      outcomesNl: [effortNl, wording.chaptersAreOpenNl, failedNl],
    };
  }
  return {
    introNl: `Je hebt ${wording.examInSentenceNl} al gehaald. Je kunt hem opnieuw doen om te oefenen.`,
    outcomesNl: [
      effortNl,
      formatBestScoreNl(summary.phaseExamBestScore, summary.phaseExamPassedLevel),
      failedNl,
    ],
  };
}

interface ScriptExamResult {
  mode: ScriptExamMode;
  passed: boolean;
  /** Part 2 was already open before this attempt. */
  isRepeat: boolean;
  /** Why it failed; absent when it was stopped early, because a banner explains that. */
  reasonNl: string | undefined;
  /** Before this attempt, so without the lessons that it ticked off. */
  lessonsDoneBefore: number;
  lessonsTotal: number;
  /** At least one section on the score card has a green tick. */
  hasTickedSection: boolean;
  areAllLessonsDone: boolean;
}

function buildPassedSubtitleNl(result: ScriptExamResult): string {
  if (result.isRepeat) return `Je hebt ${getScriptWording().examInSentenceNl} opnieuw gehaald.`;
  return result.lessonsDoneBefore < result.lessonsTotal
    ? "Je kunt al Serto lezen."
    : "Je kunt nu Serto lezen.";
}

/** Leaves out what the button below already says. */
function buildFailedSubtitleNl(result: ScriptExamResult): string {
  const { reasonNl } = result;
  const wording = getScriptWording();
  if (result.isRepeat) {
    return reasonNl
      ? `${reasonNl} ${wording.chaptersStayOpenNl}.`
      : `${wording.chaptersStayOpenNl}. Je fouten komen terug in de herhaling.`;
  }
  if (result.mode === "phase") {
    return reasonNl ?? "Oefen eerst je fouten. Daarna kun je de toets opnieuw doen.";
  }
  if (!reasonNl) {
    return result.lessonsDoneBefore > 0 ? wording.continueInPartNl : wording.beginAtPartNl;
  }
  if (result.areAllLessonsDone) return `${reasonNl} Alle schriftlessen zijn afgevinkt.`;
  return result.hasTickedSection
    ? `${reasonNl} Onderdelen met een vinkje zijn afgerond.`
    : reasonNl;
}

/**
 * On a failed early exam a green tick means that the lessons of that section are done. Ticking off
 * asks the chosen pass mark, so half right without finished lessons stays neutral. Too low is always
 * red.
 */
export function buildEarlyFailScoreRows(
  pillarScores: ScriptExamEvaluation["pillarScores"],
  completedLessonIds: readonly string[],
  isAborted: boolean,
  level: ExamLevel
): ExamScoreRow[] {
  return buildExamScoreRows(pillarScores).map((row, idx) => {
    if (row.state !== "passed") return row;
    const lessonIds = SCRIPT_PILLAR_LESSON_IDS[pillarScores[idx].pillar];
    if (lessonIds.every((id) => completedLessonIds.includes(id))) return row;
    const scoreNl = `${row.label}: ${formatScoreNl(row.correct, row.total)} goed`;
    const needed = getRequiredCorrect(level, row.total);
    const creditNl = `vanaf ${needed} van de ${row.total} goed`;
    return isAborted
      ? { ...row, state: "neutral", accessibilityLabelNl: scoreNl }
      : {
          ...row,
          state: "neutral",
          noteNl: `Afvinken ${creditNl}`,
          accessibilityLabelNl: `${scoreNl}, afvinken ${creditNl}`,
        };
  });
}

export function buildScriptExamResultCopyNl(result: ScriptExamResult): {
  titleNl: string;
  subtitleNl: string;
} {
  if (result.passed) {
    return {
      titleNl: `${getScriptWording().examShortNl} gehaald`,
      subtitleNl: buildPassedSubtitleNl(result),
    };
  }
  return {
    titleNl: result.isRepeat
      ? "Deze keer niet gehaald"
      : `${getScriptWording().examShortNl} nog niet gehaald`,
    subtitleNl: buildFailedSubtitleNl(result),
  };
}

interface ScriptRouteCopy {
  isSkipped: boolean;
  partOneStatusNl: string;
  nextPartTitleNl: string;
  accessibilityLabelNl: string;
}

/** What passing Fasetoets 1 did to Part 1, for the eye and as one screen reader label. */
export function buildScriptRouteCopyNl(lessonsDone: number, lessonsTotal: number): ScriptRouteCopy {
  const [nextPart] = getLearningPath().parts;
  const nextPartTitleNl = `${getFirstCurriculumPartLabelNl()}: ${nextPart.titleNl}`;
  const { partTitleNl, nextStopStatusNl } = getScriptWording();
  const toLabelNl = (statusNl: string) =>
    `${partTitleNl}, ${statusNl}. ${nextPartTitleNl}, ${nextStopStatusNl.toLowerCase()}.`;
  const skippedChapters = Math.max(0, lessonsTotal - lessonsDone);
  if (skippedChapters === 0) {
    return {
      isSkipped: false,
      partOneStatusNl: "Afgerond",
      nextPartTitleNl,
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
    nextPartTitleNl,
    accessibilityLabelNl: toLabelNl(`${countsNl ?? "overgeslagen"}, blijft in het leerpad`),
  };
}

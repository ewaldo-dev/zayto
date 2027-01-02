import { formatChapterCountsNl } from "../../../engine/chapterCountsFormatter";
import { getDisplayPhaseNumber, getLearningPath } from "../../../engine/learningPathMeta";
import { LearningProgressSnapshot, PhaseProgressSummary } from "../../../engine/learningProgress";
import { ScriptPhaseSummary } from "../../alphabet/engine/scriptCurriculum";
import { getScriptWording } from "../../../engine/scriptWording";
import { isScriptMainStep } from "../../../engine/learningProgressModel";

export interface CurriculumPartSummary {
  partNumber: number;
  titleNl: string;
  shortLabelNl: string;
  headerNl: string;
  phases: PhaseProgressSummary[];
  passedChapters: number;
  skippedChapters: number;
  resumedChapters: number;
  totalChapters: number;
  passedPhaseExams: number;
  totalPhaseExams: number;
  averageScore: number | null;
  progressRatio: number;
  isFullyPassed: boolean;
  /** The learner starts after this part, and did not pass all of its phase exams. */
  isBeforeStart: boolean;
  isUnlocked: boolean;
  hasActiveTarget: boolean;
}

export interface ActiveJumpTarget {
  targetKey: string;
  labelNl: string;
}

/**
 * Groups resolved learning phases into the parts of the learning path
 * with milestone counts, average exam scores, and active-target detection.
 */
export function buildCurriculumParts(progress: LearningProgressSnapshot): CurriculumPartSummary[] {
  return getLearningPath()
    .parts.map((def) => {
      const phases = progress.phases.filter((p) => def.phaseIds.includes(p.phase.id));
      const totalChapters = phases.reduce((sum, p) => sum + p.totalChapters, 0);
      const passedChapters = phases.reduce((sum, p) => sum + p.passedChapters, 0);
      const skippedChapters = phases.reduce((sum, p) => sum + p.skippedChapters, 0);
      const resumedChapters = phases.reduce((sum, p) => sum + p.resumedChapters, 0);
      const totalPhaseExams = phases.length;
      const passedPhaseExams = phases.filter((p) => p.phaseExamPassed).length;

      const scores: number[] = [];
      for (const phase of phases) {
        for (const lesson of phase.lessons) {
          if (lesson.chapterState === "passed" && typeof lesson.bestExamScore === "number") {
            scores.push(lesson.bestExamScore);
          }
        }
        if (phase.phaseExamPassed && typeof phase.phaseExamBestScore === "number") {
          scores.push(phase.phaseExamBestScore);
        }
      }

      const averageScore =
        scores.length > 0
          ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
          : null;

      // The phase exams decide where the learner is; chapters may have been skipped (ADR-025).
      const isFullyPassed =
        totalChapters > 0 && totalPhaseExams > 0 && passedPhaseExams === totalPhaseExams;

      const isBeforeStart =
        phases.some((p) => p.isBeforeStart) &&
        phases.every((p) => p.isBeforeStart || p.phaseExamPassed);

      const isUnlocked = !progress.isScriptGateActive && phases.some((p) => p.isPhaseUnlocked);

      const hasActiveTarget = phases.some(
        (p) =>
          p.phaseExamKey === progress.activePhaseExamKey ||
          p.lessons.some((l) => l.id === progress.activeLessonId && l.chapterState !== "passed")
      );

      const totalSteps = totalChapters + totalPhaseExams;
      const completedSteps = passedChapters + passedPhaseExams;
      const progressRatio = totalSteps > 0 ? Math.min(1, completedSteps / totalSteps) : 0;

      return {
        partNumber: def.partNumber,
        titleNl: def.titleNl,
        shortLabelNl: def.shortLabelNl,
        headerNl: def.headerNl,
        phases,
        passedChapters,
        skippedChapters,
        resumedChapters,
        totalChapters,
        passedPhaseExams,
        totalPhaseExams,
        averageScore,
        progressRatio,
        isFullyPassed,
        isBeforeStart,
        isUnlocked,
        hasActiveTarget,
      };
    })
    .filter((part) => part.phases.length > 0);
}

/**
 * Formats a concise Dutch milestone subtitle for a completed part anchor card
 * short enough to fit cleanly on a single mobile line without truncation.
 */
export function buildPartMilestoneSubtitle(part: CurriculumPartSummary): string {
  const countsNl =
    formatChapterCountsNl(part) ?? `${part.passedChapters}/${part.totalChapters} hoofdstukken`;
  return part.averageScore !== null
    ? `${countsNl}, gem. ${part.averageScore}%`
    : `${countsNl}, ${part.passedPhaseExams} fasetoetsen`;
}

/**
 * Status of the collapsed Part 1. Skipped lessons follow from the ones that are not done, and
 * progress from before exam results existed has no score to show.
 */
export function buildScriptAnchorStatusNl(
  summary: ScriptPhaseSummary,
  learnedCount: number,
  totalCount: number
): string {
  const { completedCount } = summary;
  const wording = getScriptWording();
  const scorePct = summary.phaseExamPassed ? summary.phaseExamBestScore : null;
  const skippedChapters = Math.max(0, summary.totalCount - completedCount);

  if (skippedChapters === 0) {
    const scoreNl =
      scorePct !== null ? `${wording.examShortNl}: ${scorePct}%` : "Schrift aangetoond";
    return !summary.isSkipped && totalCount > 0
      ? `${scoreNl}, ${learnedCount}/${totalCount} tekens geleerd`
      : scoreNl;
  }
  if (completedCount === 0) {
    return scorePct !== null
      ? `Overgeslagen via ${wording.examInSentenceNl} (${scorePct}%)`
      : "Overgeslagen";
  }
  const countsNl = formatChapterCountsNl({
    passedChapters: completedCount,
    skippedChapters,
    resumedChapters: 0,
  });
  return scorePct !== null ? `${countsNl}, toets ${scorePct}%` : (countsNl ?? "");
}

/**
 * Builds the top header subtitle without repeating part completion badges
 * already shown by the collapsed anchor cards below.
 */
export function buildLearnPathHeaderSubtitle(
  progress: LearningProgressSnapshot,
  scriptSummary: ScriptPhaseSummary
): string {
  if (isScriptMainStep(progress)) {
    return getScriptWording().describeLessonsDoneNl(
      `${scriptSummary.completedCount}/${scriptSummary.totalCount}`
    );
  }

  // A zero after a later start point would read as lost progress (ADR-029).
  const startPhase = progress.phases.find((phase) => !phase.isBeforeStart);
  if (progress.passedChaptersCount === 0 && startPhase && startPhase !== progress.phases[0]) {
    return `Je start bij hoofdstuk ${startPhase.phase.minOrder}`;
  }

  return `${progress.passedChaptersCount} van ${progress.totalChaptersCount} hoofdstukken behaald`;
}

/** The next script step may not hide inside a collapsed phase (ADR-028). */
function holdsScriptStep(phase: PhaseProgressSummary, openScriptOrder: number | null): boolean {
  return phase.lessons.some((l) => l.orderIndex === openScriptOrder);
}

/**
 * Curriculum parts that are completed or before the start point collapse by default unless they contain the active target.
 */
export function shouldCollapsePartByDefault(
  part: CurriculumPartSummary,
  openScriptOrder: number | null = null
): boolean {
  return (
    (part.isFullyPassed || part.isBeforeStart) &&
    !part.hasActiveTarget &&
    !part.phases.some((phase) => holdsScriptStep(phase, openScriptOrder))
  );
}

/**
 * Phases that are completed or before the start point collapse by default unless they contain the active target.
 */
export function shouldCollapsePhaseByDefault(
  phase: PhaseProgressSummary,
  activeLessonId: string | null,
  activePhaseExamKey: string | null,
  openScriptOrder: number | null = null
): boolean {
  const isLeftBehind = phase.phaseExamPassed || phase.isBeforeStart;
  if (!isLeftBehind || holdsScriptStep(phase, openScriptOrder)) {
    return false;
  }
  if (activePhaseExamKey && phase.phaseExamKey === activePhaseExamKey) {
    return false;
  }
  if (
    activeLessonId &&
    phase.lessons.some((l) => l.id === activeLessonId && l.chapterState !== "passed")
  ) {
    return false;
  }
  // A recommendation the learner was pointed to may not hide inside a collapsed phase.
  return !phase.lessons.some((l) => l.isRecommended && l.displayStatus === "skipped");
}

/**
 * Resolves the floating jump-to-active-target pill metadata for the Learning Path.
 */
export function getActiveJumpTarget(
  progress: LearningProgressSnapshot,
  scriptSummary: ScriptPhaseSummary
): ActiveJumpTarget | null {
  // Between the chapters, a half done script exam is the active card without being the main step.
  const isScriptExamBetweenChapters =
    Boolean(getLearningPath().scriptSchedule) &&
    progress.activePhaseExamKey === scriptSummary.phaseExamKey;
  if (isScriptMainStep(progress) || isScriptExamBetweenChapters) {
    if (scriptSummary.isPhaseExamReady) {
      return {
        targetKey: scriptSummary.phaseExamKey,
        labelNl: `Naar ${getScriptWording().examInSentenceNl}`,
      };
    }
    if (scriptSummary.activeLesson) {
      return {
        targetKey: scriptSummary.activeLesson.id,
        labelNl: `Naar schriftles S${scriptSummary.activeLesson.order}`,
      };
    }
    return null;
  }

  if (progress.activePhaseExamKey) {
    const activePhase = progress.phases.find((p) => p.phaseExamKey === progress.activePhaseExamKey);
    if (activePhase) {
      const displayNum = getDisplayPhaseNumber(activePhase.phase.id);
      return {
        targetKey: activePhase.phaseExamKey,
        labelNl: `Naar Fasetoets ${displayNum}`,
      };
    }
  }

  if (progress.activeLessonId) {
    for (const phase of progress.phases) {
      const lesson = phase.lessons.find((l) => l.id === progress.activeLessonId);
      if (lesson) {
        return {
          targetKey: lesson.id,
          labelNl: `Naar hoofdstuk ${lesson.orderIndex}`,
        };
      }
    }
  }

  return null;
}

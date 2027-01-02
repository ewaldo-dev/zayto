import {
  ActiveExamSessionSummary,
  ExamResultRow,
  LessonWithProgress,
} from "../core/db/repositories";
import type { LearningGoal } from "../core/preferences/userPreferencesModel";
import { ScriptPhaseSummary } from "../features/alphabet/engine/scriptCurriculum";
import { buildPhaseLockMessageNl, resolveChapterLock } from "./chapterLockModel";
import {
  findLearningPhaseForOrder,
  getDisplayPhaseNumber,
  getLearningPath,
  isActivePathLesson,
  isReadWriteOnly,
  phaseExamKey,
} from "./learningPathMeta";
import { resolveActiveTarget, resolveNextAction } from "./learningNextAction";
import {
  ChapterLockInfo,
  getEffectiveChapterState,
  hasVisitedChapter,
  LearningProgressSnapshot,
  OpenPhaseExam,
  PhaseChapter,
  PhaseProgressSummary,
  isScriptMainStep,
  resolveChapterDisplayStatus,
} from "./learningProgressModel";
import { getScriptWording } from "./scriptWording";
import { resolveScheduledScriptAction } from "./scriptScheduleModel";

export {
  ChapterDisplayStatus,
  ChapterLockInfo,
  LearningNextAction,
  LearningProgressSnapshot,
  LockReason,
  OpenPhaseExam,
  PhaseChapter,
  PhaseProgressSummary,
  ScriptNextAction,
  isScriptMainStep,
} from "./learningProgressModel";

/**
 * Pure single-source-of-truth resolver for Zayto's learning progress, hybrid mastery gating
 * (hard per phase + max 1 chapter ahead), and next recommended action.
 * Shared by DashboardScreen, LearnPathScreen, and ExamReportView.
 */
export function resolveLearningProgress(
  allLessons: LessonWithProgress[],
  examResults: Record<string, ExamResultRow>,
  activeSessions: ActiveExamSessionSummary[],
  nowMs = Date.now(),
  scriptPhase: ScriptPhaseSummary | null = null,
  learningGoal: LearningGoal = "speak"
): LearningProgressSnapshot {
  // Exclude empty lessons and parked non-path alphabet chapters
  const playableLessons = allLessons
    .filter((l) => l.totalWords > 0 && isActivePathLesson(l))
    .map((l) => ({
      ...l,
      chapterState: getEffectiveChapterState(l),
    }))
    .sort((a, b) => a.orderIndex - b.orderIndex);

  const { phases: pathPhases, scriptTrack, scriptSchedule } = getLearningPath();
  const isBeside = scriptTrack === "beside";
  const isPhaseExamPassed = (phaseId: number) =>
    Boolean(examResults[phaseExamKey(phaseId)]?.passed);

  // An early phase exam moves the learner on without any learned word, so it counts as progress.
  const hasAnyRegularProgress =
    playableLessons.some((l) => l.chapterState !== "upcoming") ||
    pathPhases.some((phase) => isPhaseExamPassed(phase.id));
  const isScriptGateActive = Boolean(
    !isBeside && scriptPhase && !scriptPhase.isPhaseFullyPassed && !hasAnyRegularProgress
  );
  const scriptLockMessageNl = isScriptGateActive ? getScriptWording().chapterLockNl : null;

  // Unpassed chapters of a passed phase are left behind: they never limit or steer the path.
  const pathLessons = playableLessons.filter((l) => {
    const phase = findLearningPhaseForOrder(l.orderIndex);
    return phase === null || !isPhaseExamPassed(phase.id);
  });
  const openChapterExams = pathLessons.filter(
    (l) => l.chapterState === "ready_for_exam" || l.chapterState === "needs_remediation"
  );
  // Beside the script, known words alone can finish a chapter: that never holds the learner back.
  const pendingChapterExams = openChapterExams.filter((l) => !isBeside || hasVisitedChapter(l));
  const knownChapterExams = openChapterExams.filter((l) => !pendingChapterExams.includes(l));
  const pendingChapterExamsCount = pendingChapterExams.length;

  const phases: PhaseProgressSummary[] = [];
  const chapterLocks: Record<string, ChapterLockInfo> = {};

  for (const phase of pathPhases) {
    const phaseLessons = playableLessons.filter(
      (l) => l.orderIndex >= phase.minOrder && l.orderIndex <= phase.maxOrder
    );
    if (phaseLessons.length === 0) continue;

    const prevPhase = phases.length > 0 ? phases[phases.length - 1] : null;
    const isPhaseUnlocked = prevPhase === null ? true : prevPhase.phaseExamPassed;
    const openPhase = phases.find((p) => !p.phaseExamPassed);
    const phaseLockMessageNl =
      !isPhaseUnlocked && openPhase
        ? buildPhaseLockMessageNl(
            getDisplayPhaseNumber(phase.id),
            getDisplayPhaseNumber(openPhase.phase.id)
          )
        : null;

    const examKey = phaseExamKey(phase.id);
    const phaseExam = examResults[examKey];
    const phaseExamPassed = isPhaseExamPassed(phase.id);
    const isPhaseExamUnlocked = isPhaseUnlocked && !isScriptGateActive;

    const lessons: PhaseChapter[] = phaseLessons.map((lesson, idx) => {
      const lock = resolveChapterLock(phaseLessons, idx, {
        isPhaseUnlocked,
        phaseExamPassed,
        phaseLockMessageNl,
        scriptLockMessageNl,
        pendingChapterExamsCount,
      });
      chapterLocks[lesson.id] = lock;
      return {
        ...lesson,
        displayStatus: resolveChapterDisplayStatus(lesson, lock.isLocked, phaseExamPassed),
      };
    });
    const passedChapters = lessons.filter((l) => l.displayStatus === "passed").length;
    const skippedChapters = lessons.filter((l) => l.displayStatus === "skipped").length;
    const allChaptersPassed = passedChapters === lessons.length;

    phases.push({
      phase,
      lessons,
      passedChapters,
      skippedChapters,
      resumedChapters: phaseExamPassed ? lessons.length - passedChapters - skippedChapters : 0,
      totalChapters: lessons.length,
      allChaptersPassed,
      phaseExamKey: examKey,
      phaseExamPassed,
      phaseExamNeedsRemediation: !phaseExamPassed && Boolean(phaseExam?.needsRemediation),
      phaseExamBestScore: phaseExam ? phaseExam.bestScore : null,
      isPhaseExamReady: isPhaseUnlocked && allChaptersPassed && !phaseExamPassed,
      isPhaseExamEarly: isPhaseExamUnlocked && !allChaptersPassed && !phaseExamPassed,
      isPhaseUnlocked,
      isPhaseExamUnlocked,
      phaseExamLockMessageNl: isPhaseExamUnlocked
        ? null
        : (scriptLockMessageNl ?? phaseLockMessageNl),
    });
  }

  const passedChaptersCount = playableLessons.filter((l) => l.chapterState === "passed").length;
  const totalChaptersCount = playableLessons.length;
  const passedPhasesCount = phases.filter((p) => p.phaseExamPassed).length;
  const totalPhasesCount = phases.length;

  const readyPhaseExams = phases.filter((p) => p.isPhaseExamReady);
  const pendingExamsCount = pendingChapterExamsCount + readyPhaseExams.length;

  const openPhase = phases.find((p) => p.isPhaseExamUnlocked && !p.phaseExamPassed);
  const openPhaseExam: OpenPhaseExam | null = openPhase
    ? {
        examKey: openPhase.phaseExamKey,
        displayPhaseNum: getDisplayPhaseNumber(openPhase.phase.id),
        needsRemediation: openPhase.phaseExamNeedsRemediation,
        remediationLessonId: openPhase.lessons[openPhase.lessons.length - 1].id,
      }
    : null;

  const primaryAction = resolveNextAction({
    playableLessons,
    pathLessons,
    pendingChapterExams,
    knownChapterExams,
    chapterLocks,
    phases,
    activeSessions,
    nowMs,
    scriptPhase,
    isScriptFirst: isScriptGateActive || isReadWriteOnly(learningGoal),
  });
  const scriptSideAction =
    scriptSchedule && scriptPhase && !isScriptMainStep({ isScriptGateActive, primaryAction })
      ? resolveScheduledScriptAction({
          schedule: scriptSchedule,
          scriptPhase,
          playableLessons,
          pathLessons,
          chapterLocks,
        })
      : null;
  const { activeLessonId, activePhaseExamKey, targetPhaseId } = resolveActiveTarget(
    primaryAction,
    phases,
    scriptPhase
  );

  const currentPhase =
    (targetPhaseId !== null ? phases.find((p) => p.phase.id === targetPhaseId) : null) ??
    phases.find((p) => !p.phaseExamPassed) ??
    phases[phases.length - 1] ??
    null;

  return {
    phases,
    currentPhase,
    passedChaptersCount,
    totalChaptersCount,
    passedPhasesCount,
    totalPhasesCount,
    pendingChapterExamsCount,
    pendingExamsCount,
    chapterLocks,
    activeLessonId,
    activePhaseExamKey,
    openPhaseExam,
    primaryAction,
    scriptPhase,
    isScriptGateActive,
    ...(isBeside && { scriptSideAction }),
  };
}

import {
  ActiveExamSessionSummary,
  ExamResultRow,
  LessonWithProgress,
} from "../core/db/repositories";
import type { LearningGoal } from "../core/preferences/userPreferencesModel";
import { ScriptPhaseSummary } from "../features/alphabet/engine/scriptCurriculum";
import { buildPhaseLockMessageNl, resolveChapterLock } from "./chapterLockModel";
import {
  getDisplayPhaseNumber,
  getLearningPath,
  isActivePathLesson,
  isChapterLeftBehind,
  isKnownExamKey,
  isPhaseBeforeStart,
  isReadWriteOnly,
  phaseExamKey,
} from "./learningPathMeta";
import { resolveActiveTarget, resolveNextAction } from "./learningNextAction";
import {
  ChapterLockInfo,
  type CourseRound,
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
import { resolveLetterTurn, resolveScheduledScriptExam } from "./scriptScheduleModel";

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

function isLeftBehind(phase: PhaseProgressSummary): boolean {
  return phase.phaseExamPassed || Boolean(phase.isBeforeStart);
}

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
  learningGoal: LearningGoal = "speak",
  /** From `LearningStartRepository`; null starts at the first phase. */
  startPhaseId: number | null = null,
  /** Only beside the script: words and letters take turns. */
  lastCourseRound: CourseRound | null = null
): LearningProgressSnapshot {
  // Exclude empty lessons and parked non-path alphabet chapters
  const playableLessons = allLessons
    .filter((l) => l.totalWords > 0 && isActivePathLesson(l))
    .map((l) => ({
      ...l,
      chapterState: getEffectiveChapterState(l),
    }))
    .sort((a, b) => a.orderIndex - b.orderIndex);

  const { phases: pathPhases, scriptTrack, scriptSchedule, previousPath } = getLearningPath();
  const isBeside = scriptTrack === "beside";
  const isExamPassed = (examKey: string) => Boolean(examResults[examKey]?.passed);
  const isPhaseExamPassed = (phaseId: number) => isExamPassed(phaseExamKey(phaseId));

  // An early phase exam moves the learner on without any learned word, so it counts as progress.
  const hasAnyRegularProgress =
    playableLessons.some((l) => l.chapterState !== "upcoming") ||
    pathPhases.some((phase) => isPhaseExamPassed(phase.id));
  const isScriptGateActive = Boolean(
    !isBeside && scriptPhase && !scriptPhase.isPhaseFullyPassed && !hasAnyRegularProgress
  );
  const scriptLockMessageNl = isScriptGateActive ? getScriptWording().chapterLockNl : null;

  const pathLessons = playableLessons.filter(
    (l) => !isChapterLeftBehind(l.orderIndex, isExamPassed, startPhaseId)
  );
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
    const phaseExamPassed = isPhaseExamPassed(phase.id);
    const isBeforeStart = !phaseExamPassed && isPhaseBeforeStart(phase.id, startPhaseId);
    const isPhaseUnlocked = isBeforeStart || prevPhase === null || isLeftBehind(prevPhase);
    const openPhase = phases.find((p) => !isLeftBehind(p));
    const phaseLockMessageNl =
      !isPhaseUnlocked && openPhase
        ? buildPhaseLockMessageNl(
            getDisplayPhaseNumber(phase.id),
            getDisplayPhaseNumber(openPhase.phase.id)
          )
        : null;

    const examKey = phaseExamKey(phase.id);
    const phaseExam = examResults[examKey];
    const isPhaseExamUnlocked = isPhaseUnlocked && !isScriptGateActive;

    const lessons: PhaseChapter[] = phaseLessons.map((lesson, idx) => {
      const lock = resolveChapterLock(phaseLessons, idx, {
        isPhaseUnlocked,
        isPhaseLeftBehind: phaseExamPassed || isBeforeStart,
        phaseLockMessageNl,
        scriptLockMessageNl,
        pendingChapterExamsCount,
      });
      chapterLocks[lesson.id] = lock;
      return {
        ...lesson,
        displayStatus: resolveChapterDisplayStatus(
          lesson,
          lock.isLocked,
          phaseExamPassed,
          isBeforeStart
        ),
      };
    });
    const passedChapters = lessons.filter((l) => l.displayStatus === "passed").length;
    const skippedChapters = lessons.filter((l) => l.displayStatus === "skipped").length;
    const beforeStartChapters = lessons.filter((l) => l.displayStatus === "before_start").length;
    const allChaptersPassed = passedChapters === lessons.length;

    phases.push({
      phase,
      lessons,
      passedChapters,
      skippedChapters,
      resumedChapters:
        phaseExamPassed || isBeforeStart
          ? lessons.length - passedChapters - skippedChapters - beforeStartChapters
          : 0,
      totalChapters: lessons.length,
      allChaptersPassed,
      phaseExamKey: examKey,
      phaseExamPassed,
      ...(isBeforeStart && { isBeforeStart }),
      phaseExamNeedsRemediation: !phaseExamPassed && Boolean(phaseExam?.needsRemediation),
      phaseExamBestScore: phaseExam ? phaseExam.bestScore : null,
      // The exam of a phase before the start stays open, but the path never asks for it.
      isPhaseExamReady: isPhaseUnlocked && allChaptersPassed && !phaseExamPassed && !isBeforeStart,
      isPhaseExamEarly: isPhaseExamUnlocked && !phaseExamPassed && !allChaptersPassed,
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

  const openPhase = phases.find((p) => p.isPhaseExamUnlocked && !isLeftBehind(p));
  const openPhaseExam: OpenPhaseExam | null = openPhase
    ? {
        examKey: openPhase.phaseExamKey,
        displayPhaseNum: getDisplayPhaseNumber(openPhase.phase.id),
        needsRemediation: openPhase.phaseExamNeedsRemediation,
        remediationLessonId: openPhase.lessons[openPhase.lessons.length - 1].id,
      }
    : null;

  const lessonIds = new Set(playableLessons.map((lesson) => lesson.id));
  const scheduleInput =
    scriptSchedule && scriptPhase
      ? { schedule: scriptSchedule, scriptPhase, playableLessons, pathLessons, chapterLocks }
      : null;
  const isScriptFirst = isScriptGateActive || isReadWriteOnly(learningGoal);
  const primaryAction = resolveNextAction({
    playableLessons,
    pathLessons,
    pendingChapterExams,
    knownChapterExams,
    chapterLocks,
    phases,
    activeSessions: previousPath
      ? activeSessions.filter((session) => isKnownExamKey(session.examKey, lessonIds))
      : activeSessions,
    nowMs,
    scriptPhase,
    isScriptFirst,
    letterTurn:
      scheduleInput && !isScriptFirst ? resolveLetterTurn(scheduleInput, lastCourseRound) : null,
  });
  const scriptSideAction =
    scheduleInput && !isScriptMainStep({ isScriptGateActive, primaryAction })
      ? resolveScheduledScriptExam(scheduleInput)
      : null;
  const { activeLessonId, activePhaseExamKey, targetPhaseId } = resolveActiveTarget(
    primaryAction,
    phases,
    scriptPhase
  );

  const currentPhase =
    (targetPhaseId !== null ? phases.find((p) => p.phase.id === targetPhaseId) : null) ??
    phases.find((p) => !isLeftBehind(p)) ??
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

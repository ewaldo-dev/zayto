import {
  ActiveExamSessionSummary,
  ExamResultRow,
  LessonWithProgress,
} from "../core/db/repositories";
import { ScriptPhaseSummary } from "../features/alphabet/engine/scriptCurriculum";
import {
  buildPhaseLockMessageNl,
  resolveChapterLock,
  SCRIPT_LOCK_MESSAGE_NL,
} from "./chapterLockModel";
import {
  findLearningPhaseForOrder,
  getDisplayPhaseNumber,
  getLearningPath,
  isActivePathLesson,
  phaseExamKey,
} from "./learningPathMeta";
import {
  ChapterLockInfo,
  getEffectiveChapterState,
  LearningNextAction,
  LearningProgressSnapshot,
  MAX_PENDING_CHAPTER_EXAMS_FOR_ADVANCE,
  OpenPhaseExam,
  PhaseChapter,
  PhaseProgressSummary,
  pickWeakestPassedLesson,
  resolveChapterDisplayStatus,
  resolveSessionMeta,
} from "./learningProgressModel";

export {
  ChapterDisplayStatus,
  ChapterLockInfo,
  LearningNextAction,
  LearningProgressSnapshot,
  LockReason,
  OpenPhaseExam,
  PhaseChapter,
  PhaseProgressSummary,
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
  scriptPhase: ScriptPhaseSummary | null = null
): LearningProgressSnapshot {
  // Exclude empty lessons and parked non-path alphabet chapters
  const playableLessons = allLessons
    .filter((l) => l.totalWords > 0 && isActivePathLesson(l))
    .map((l) => ({
      ...l,
      chapterState: getEffectiveChapterState(l),
    }))
    .sort((a, b) => a.orderIndex - b.orderIndex);

  const pathPhases = getLearningPath().phases;
  const isPhaseExamPassed = (phaseId: number) => Boolean(examResults[phaseExamKey(phaseId)]?.passed);

  // An early phase exam moves the learner on without any learned word, so it counts as progress.
  const hasAnyRegularProgress =
    playableLessons.some((l) => l.chapterState !== "upcoming") ||
    pathPhases.some((phase) => isPhaseExamPassed(phase.id));
  const isScriptGateActive = Boolean(
    scriptPhase && !scriptPhase.isPhaseFullyPassed && !hasAnyRegularProgress
  );
  const scriptLockMessageNl = isScriptGateActive ? SCRIPT_LOCK_MESSAGE_NL : null;

  // Unpassed chapters of a passed phase are left behind: they never limit or steer the path.
  const pathLessons = playableLessons.filter((l) => {
    const phase = findLearningPhaseForOrder(l.orderIndex);
    return phase === null || !isPhaseExamPassed(phase.id);
  });
  const pendingChapterExams = pathLessons.filter(
    (l) => l.chapterState === "ready_for_exam" || l.chapterState === "needs_remediation"
  );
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

  const sumPhases = (count: (phase: PhaseProgressSummary) => number) =>
    phases.reduce((sum, phase) => sum + count(phase), 0);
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

  // Secondary escape-hatch lesson must be unlocked and have unlearned words
  const secondaryLesson =
    pathLessons.find((l) => l.progressPercent < 100 && !(chapterLocks[l.id]?.isLocked ?? false)) ??
    null;

  const chapterExamLockNoteNl =
    !secondaryLesson && pendingChapterExamsCount >= MAX_PENDING_CHAPTER_EXAMS_FOR_ADVANCE
      ? "Haal eerst een toets om het volgende hoofdstuk vrij te spelen."
      : null;

  // Priority 1 & 2: In-progress exam sessions (valid remaining time vs. expired)
  let primaryAction: LearningNextAction | null = null;
  const pathSessions = activeSessions.filter(
    (session) =>
      !playableLessons.some(
        (l) =>
          session.examKey === `chapter_${l.id}` &&
          l.chapterState !== "passed" &&
          !pathLessons.includes(l)
      )
  );
  if (pathSessions.length > 0) {
    const sortedSessions = pathSessions.sort((a, b) => b.startedAt - a.startedAt);
    const withRemaining = sortedSessions.map((session) => {
      const elapsedSec = Math.max(0, Math.floor((nowMs - session.startedAt) / 1000));
      const remainingSec = Math.max(0, session.timeLimitSec - elapsedSec);
      return { session, remainingSec };
    });

    const liveSession = withRemaining.find((s) => s.remainingSec > 0);
    if (liveSession) {
      const meta = resolveSessionMeta(liveSession.session, playableLessons);
      primaryAction = {
        kind: "resume_exam",
        session: liveSession.session,
        remainingSec: liveSession.remainingSec,
        ...meta,
      };
    } else {
      const expired = withRemaining[0];
      const meta = resolveSessionMeta(expired.session, playableLessons);
      primaryAction = {
        kind: "expired_exam",
        session: expired.session,
        ...meta,
      };
    }
  }

  // Priority 3: Part 1 (Het Schrift + Fasetoets 1) when active for learners without prior regular progress
  if (!primaryAction && isScriptGateActive && scriptPhase) {
    if (scriptPhase.isPhaseExamReady) {
      primaryAction = {
        kind: "script_phase_exam",
        examKey: scriptPhase.phaseExamKey,
        needsRemediation: scriptPhase.phaseExamNeedsRemediation,
      };
    } else if (scriptPhase.activeLesson) {
      primaryAction = {
        kind: "script_lesson",
        lesson: scriptPhase.activeLesson,
        completedCount: scriptPhase.completedCount,
        totalCount: scriptPhase.totalCount,
      };
    }
  }

  // Priority 4: Earliest unlocked, unpassed phase exam
  if (!primaryAction && readyPhaseExams.length > 0) {
    const targetPhase = readyPhaseExams[0];
    const lastLessonInPhase = targetPhase.lessons[targetPhase.lessons.length - 1];
    primaryAction = {
      kind: "phase_exam",
      phase: targetPhase.phase,
      examKey: targetPhase.phaseExamKey,
      needsRemediation: targetPhase.phaseExamNeedsRemediation,
      remediationTargetLessonId: lastLessonInPhase?.id ?? "",
      secondaryLesson,
    };
  }

  // Priority 4: Earliest unlocked chapter ready for exam or remediation
  const unlockedPendingChapterExams = pendingChapterExams.filter(
    (l) => !(chapterLocks[l.id]?.isLocked ?? false)
  );
  if (!primaryAction && unlockedPendingChapterExams.length > 0) {
    const targetLesson = unlockedPendingChapterExams[0];
    const examKey = `chapter_${targetLesson.id}`;
    if (targetLesson.chapterState === "needs_remediation") {
      primaryAction = {
        kind: "remediate_exam",
        lesson: targetLesson,
        examKey,
        secondaryLesson,
        lockNoteNl: chapterExamLockNoteNl,
      };
    } else {
      primaryAction = {
        kind: "chapter_exam",
        lesson: targetLesson,
        examKey,
        secondaryLesson,
        lockNoteNl: chapterExamLockNoteNl,
      };
    }
  }

  // Priority 5: Earliest unlocked in-progress lesson, then earliest unlocked upcoming lesson
  if (!primaryAction && playableLessons.length > 0) {
    const nextLesson =
      pathLessons.find(
        (l) => l.chapterState === "in_progress" && !(chapterLocks[l.id]?.isLocked ?? false)
      ) ??
      pathLessons.find(
        (l) => l.chapterState === "upcoming" && !(chapterLocks[l.id]?.isLocked ?? false)
      ) ??
      null;

    if (nextLesson) {
      primaryAction = {
        kind: "lesson",
        lesson: nextLesson,
        phase: findLearningPhaseForOrder(nextLesson.orderIndex),
      };
    }
  }

  // Priority 6: Course completed (all phase exams passed, chapters may be skipped)
  if (!primaryAction && playableLessons.length > 0) {
    primaryAction = {
      kind: "completed",
      passedChapters: passedChaptersCount,
      skippedChapters: sumPhases((p) => p.skippedChapters),
      resumedChapters: sumPhases((p) => p.resumedChapters),
      totalChapters: totalChaptersCount,
      passedPhases: passedPhasesCount,
      totalPhases: totalPhasesCount,
      refreshLesson: pickWeakestPassedLesson(playableLessons),
      firstSkippedLesson:
        phases.flatMap((p) => p.lessons).find((l) => l.displayStatus === "skipped") ?? null,
    };
  }

  // Derive activeLessonId, activePhaseExamKey, and currentPhase consistently
  let activeLessonId: string | null = null;
  let activePhaseExamKey: string | null = null;
  let targetPhaseId: number | null = null;

  if (primaryAction) {
    switch (primaryAction.kind) {
      case "resume_exam":
      case "expired_exam":
        if (primaryAction.lesson) {
          activeLessonId = primaryAction.lesson.id;
          targetPhaseId = findLearningPhaseForOrder(primaryAction.lesson.orderIndex)?.id ?? null;
        } else if (primaryAction.phase) {
          activePhaseExamKey = primaryAction.session.examKey;
          targetPhaseId = primaryAction.phase.id;
        } else if (
          primaryAction.session.examKey === scriptPhase?.phaseExamKey &&
          scriptPhase.isPhaseExamReady
        ) {
          // With script lessons left, the next lesson stays the active card.
          activePhaseExamKey = primaryAction.session.examKey;
        }
        break;
      case "phase_exam":
        activePhaseExamKey = primaryAction.examKey;
        targetPhaseId = primaryAction.phase.id;
        break;
      case "remediate_exam":
      case "chapter_exam":
      case "lesson":
        activeLessonId = primaryAction.lesson.id;
        targetPhaseId = findLearningPhaseForOrder(primaryAction.lesson.orderIndex)?.id ?? null;
        break;
      case "script_lesson":
        activeLessonId = null;
        targetPhaseId = null;
        break;
      case "script_phase_exam":
        activeLessonId = null;
        activePhaseExamKey = primaryAction.examKey;
        targetPhaseId = null;
        break;
      case "completed":
        targetPhaseId = phases[phases.length - 1]?.phase.id ?? null;
        break;
    }
  }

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
  };
}

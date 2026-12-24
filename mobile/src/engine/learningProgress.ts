import {
  ActiveExamSessionSummary,
  ExamResultRow,
  LessonWithProgress,
} from "../core/db/repositories";
import { ScriptPhaseSummary } from "../features/alphabet/engine/scriptCurriculum";
import {
  findLearningPhaseForOrder,
  getDisplayPhaseNumber,
  getShortLessonTitle,
  isActivePathLesson,
  LEARNING_PHASES,
} from "./learningPathMeta";
import {
  ChapterLockInfo,
  getEffectiveChapterState,
  LearningNextAction,
  LearningProgressSnapshot,
  MAX_PENDING_CHAPTER_EXAMS_FOR_ADVANCE,
  PhaseProgressSummary,
  pickWeakestPassedLesson,
  resolveSessionMeta,
} from "./learningProgressModel";

export {
  ChapterLockInfo,
  LearningNextAction,
  LearningProgressSnapshot,
  LockReason,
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

  const hasAnyRegularProgress = playableLessons.some((l) => l.chapterState !== "upcoming");
  const isScriptGateActive = Boolean(
    scriptPhase && !scriptPhase.isPhaseFullyPassed && !hasAnyRegularProgress
  );

  const pendingChapterExams = playableLessons.filter(
    (l) => l.chapterState === "ready_for_exam" || l.chapterState === "needs_remediation"
  );
  const pendingChapterExamsCount = pendingChapterExams.length;

  const phases: PhaseProgressSummary[] = [];
  const chapterLocks: Record<string, ChapterLockInfo> = {};

  for (const phase of LEARNING_PHASES) {
    const phaseLessons = playableLessons.filter(
      (l) => l.orderIndex >= phase.minOrder && l.orderIndex <= phase.maxOrder
    );
    if (phaseLessons.length === 0) continue;

    const prevPhase = phases.length > 0 ? phases[phases.length - 1] : null;
    const isPhaseUnlocked = prevPhase === null ? true : prevPhase.phaseExamPassed;
    const displayPhaseNum = getDisplayPhaseNumber(phase.id);
    const prevDisplayPhaseNum = prevPhase ? getDisplayPhaseNumber(prevPhase.phase.id) : null;
    const phaseLockMessageNl =
      !isPhaseUnlocked && prevPhase && prevDisplayPhaseNum !== null
        ? `Haal eerst Fasetoets ${prevDisplayPhaseNum} om Fase ${displayPhaseNum} vrij te spelen.`
        : null;

    const passedChapters = phaseLessons.filter((l) => l.chapterState === "passed").length;
    const allChaptersPassed = passedChapters === phaseLessons.length;
    const phaseExamKey = `phase_${phase.id}`;
    const phaseExam = examResults[phaseExamKey];
    const phaseExamPassed = Boolean(phaseExam?.passed);
    const phaseExamNeedsRemediation = !phaseExamPassed && Boolean(phaseExam?.needsRemediation);
    const isPhaseExamReady = isPhaseUnlocked && allChaptersPassed && !phaseExamPassed;
    const isPhaseExamUnlocked = isPhaseUnlocked && (allChaptersPassed || phaseExamPassed);
    const phaseExamLockMessageNl = isPhaseExamUnlocked
      ? null
      : isPhaseUnlocked
        ? `Haal eerst alle ${phaseLessons.length} hoofdstukken van Fase ${displayPhaseNum}.`
        : phaseLockMessageNl;

    // Compute per-chapter locks within this phase
    for (let idx = 0; idx < phaseLessons.length; idx++) {
      const lesson = phaseLessons[idx];

      // Never retroactively lock chapters the learner has already passed
      if (lesson.chapterState === "passed") {
        chapterLocks[lesson.id] = { isLocked: false, reason: null, messageNl: null };
        continue;
      }

      // Gate Part 2+ upcoming chapters while Part 1 (Het Schrift + Fasetoets 1) is active
      if (isScriptGateActive) {
        chapterLocks[lesson.id] = {
          isLocked: true,
          reason: "script_phase_incomplete",
          messageNl: scriptPhase?.isPlacementRelevant
            ? "Rond eerst Deel 1 (Het schrift) en Fasetoets 1 af, of haal de plaatsingstoets."
            : "Rond eerst Fasetoets 1 (Het schrift) af om Deel 2 vrij te spelen.",
        };
        continue;
      }

      if (!isPhaseUnlocked) {
        chapterLocks[lesson.id] = {
          isLocked: true,
          reason: "previous_phase_exam",
          messageNl: phaseLockMessageNl,
        };
        continue;
      }

      if (idx === 0) {
        chapterLocks[lesson.id] = { isLocked: false, reason: null, messageNl: null };
        continue;
      }

      const prevLesson = phaseLessons[idx - 1];
      if (prevLesson.chapterState === "passed") {
        chapterLocks[lesson.id] = { isLocked: false, reason: null, messageNl: null };
      } else if (
        prevLesson.chapterState === "ready_for_exam" ||
        prevLesson.chapterState === "needs_remediation"
      ) {
        if (pendingChapterExamsCount < MAX_PENDING_CHAPTER_EXAMS_FOR_ADVANCE) {
          chapterLocks[lesson.id] = { isLocked: false, reason: null, messageNl: null };
        } else {
          chapterLocks[lesson.id] = {
            isLocked: true,
            reason: "too_many_pending_exams",
            messageNl: "Je hebt al 2 openstaande toetsen. Haal eerst een toets om verder te gaan.",
          };
        }
      } else {
        const prevShort = getShortLessonTitle(prevLesson.orderIndex, prevLesson.titleNl);
        chapterLocks[lesson.id] = {
          isLocked: true,
          reason: "previous_chapter_incomplete",
          messageNl: `Rond eerst ${prevShort} af om dit hoofdstuk vrij te spelen.`,
        };
      }
    }

    phases.push({
      phase,
      lessons: phaseLessons,
      passedChapters,
      totalChapters: phaseLessons.length,
      allChaptersPassed,
      phaseExamKey,
      phaseExamPassed,
      phaseExamNeedsRemediation,
      phaseExamBestScore: phaseExam ? phaseExam.bestScore : null,
      isPhaseExamReady,
      isPhaseUnlocked,
      phaseLockMessageNl,
      isPhaseExamUnlocked,
      phaseExamLockMessageNl,
    });
  }

  const passedChaptersCount = playableLessons.filter((l) => l.chapterState === "passed").length;
  const totalChaptersCount = playableLessons.length;
  const passedPhasesCount = phases.filter((p) => p.phaseExamPassed).length;
  const totalPhasesCount = phases.length;

  const readyPhaseExams = phases.filter((p) => p.isPhaseExamReady);
  const pendingExamsCount = pendingChapterExamsCount + readyPhaseExams.length;

  // Secondary escape-hatch lesson must be unlocked and have unlearned words
  const secondaryLesson =
    playableLessons.find(
      (l) => l.progressPercent < 100 && !(chapterLocks[l.id]?.isLocked ?? false)
    ) ?? null;

  const chapterExamLockNoteNl =
    !secondaryLesson && pendingChapterExamsCount >= MAX_PENDING_CHAPTER_EXAMS_FOR_ADVANCE
      ? "Haal eerst een toets om het volgende hoofdstuk vrij te spelen."
      : null;

  // Priority 1 & 2: In-progress exam sessions (valid remaining time vs. expired)
  let primaryAction: LearningNextAction | null = null;
  if (activeSessions.length > 0) {
    const sortedSessions = [...activeSessions].sort((a, b) => b.startedAt - a.startedAt);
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
      playableLessons.find(
        (l) => l.chapterState === "in_progress" && !(chapterLocks[l.id]?.isLocked ?? false)
      ) ??
      playableLessons.find(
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

  // Priority 6: Course completed (all chapters and all phase exams passed)
  if (!primaryAction && playableLessons.length > 0) {
    primaryAction = {
      kind: "completed",
      passedChapters: passedChaptersCount,
      totalChapters: totalChaptersCount,
      passedPhases: passedPhasesCount,
      totalPhases: totalPhasesCount,
      refreshLesson: pickWeakestPassedLesson(playableLessons),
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
    phases.find((p) => !p.phaseExamPassed || !p.allChaptersPassed) ??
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
    primaryAction,
    scriptPhase,
    isScriptGateActive,
  };
}

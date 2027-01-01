import type { ActiveExamSessionSummary, LessonWithProgress } from "../core/db/repositories";
import type { ScriptPhaseSummary } from "../features/alphabet/engine/scriptCurriculum";
import { findLearningPhaseForOrder } from "./learningPathMeta";
import {
  ChapterLockInfo,
  LearningNextAction,
  MAX_PENDING_CHAPTER_EXAMS_FOR_ADVANCE,
  PhaseProgressSummary,
  pickWeakestPassedLesson,
  resolveSessionMeta,
} from "./learningProgressModel";

interface NextActionInput {
  playableLessons: LessonWithProgress[];
  /** Without the chapters that a passed phase exam left behind. */
  pathLessons: LessonWithProgress[];
  pendingChapterExams: LessonWithProgress[];
  chapterLocks: Record<string, ChapterLockInfo>;
  phases: PhaseProgressSummary[];
  activeSessions: ActiveExamSessionSummary[];
  nowMs: number;
  scriptPhase: ScriptPhaseSummary | null;
  isScriptGateActive: boolean;
}

/** Chooses the one step that the app recommends now. The first rule that applies wins. */
export function resolveNextAction({
  playableLessons,
  pathLessons,
  pendingChapterExams,
  chapterLocks,
  phases,
  activeSessions,
  nowMs,
  scriptPhase,
  isScriptGateActive,
}: NextActionInput): LearningNextAction | null {
  const readyPhaseExams = phases.filter((p) => p.isPhaseExamReady);
  const sumPhases = (count: (phase: PhaseProgressSummary) => number) =>
    phases.reduce((sum, phase) => sum + count(phase), 0);

  // Secondary escape-hatch lesson must be unlocked and have unlearned words
  const secondaryLesson =
    pathLessons.find((l) => l.progressPercent < 100 && !(chapterLocks[l.id]?.isLocked ?? false)) ??
    null;

  const chapterExamLockNoteNl =
    !secondaryLesson && pendingChapterExams.length >= MAX_PENDING_CHAPTER_EXAMS_FOR_ADVANCE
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
      passedChapters: playableLessons.filter((l) => l.chapterState === "passed").length,
      skippedChapters: sumPhases((p) => p.skippedChapters),
      resumedChapters: sumPhases((p) => p.resumedChapters),
      totalChapters: playableLessons.length,
      passedPhases: phases.filter((p) => p.phaseExamPassed).length,
      totalPhases: phases.length,
      refreshLesson: pickWeakestPassedLesson(playableLessons),
      firstSkippedLesson:
        phases.flatMap((p) => p.lessons).find((l) => l.displayStatus === "skipped") ?? null,
    };
  }

  return primaryAction;
}

interface ActiveTarget {
  activeLessonId: string | null;
  activePhaseExamKey: string | null;
  targetPhaseId: number | null;
}

/** The lesson, exam, and phase on the learning path that belong to the next step. */
export function resolveActiveTarget(
  primaryAction: LearningNextAction | null,
  phases: PhaseProgressSummary[],
  scriptPhase: ScriptPhaseSummary | null
): ActiveTarget {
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

  return { activeLessonId, activePhaseExamKey, targetPhaseId };
}

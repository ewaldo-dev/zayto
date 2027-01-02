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
import { buildScriptAction } from "./scriptScheduleModel";

interface NextActionInput {
  playableLessons: LessonWithProgress[];
  /** Without the chapters that a passed phase exam left behind. */
  pathLessons: LessonWithProgress[];
  /** These count against the limit. */
  pendingChapterExams: LessonWithProgress[];
  /** Finished by known words alone: open, but never in front of a lesson. */
  knownChapterExams: LessonWithProgress[];
  chapterLocks: Record<string, ChapterLockInfo>;
  phases: PhaseProgressSummary[];
  activeSessions: ActiveExamSessionSummary[];
  nowMs: number;
  scriptPhase: ScriptPhaseSummary | null;
  /** Part 1 locks the rest, or the learner chose to learn the script before anything else. */
  isScriptFirst: boolean;
  /** The letter round whose turn it is. */
  letterTurn?: Extract<LearningNextAction, { kind: "script_lesson" }> | null;
}

/** Chooses the one step that the app recommends now. The first rule that applies wins. */
export function resolveNextAction(input: NextActionInput): LearningNextAction | null {
  const { letterTurn } = input;
  const action = resolveCourseAction(input);
  const canWait =
    action?.kind === "lesson" ||
    action?.kind === "chapter_exam" ||
    action?.kind === "completed" ||
    (action?.kind === "phase_exam" && !action.needsRemediation);
  return letterTurn && canWait ? { ...letterTurn, alternative: action } : action;
}

/** The step without the letters that take turns with it. */
function resolveCourseAction({
  playableLessons,
  pathLessons,
  pendingChapterExams,
  knownChapterExams,
  chapterLocks,
  phases,
  activeSessions,
  nowMs,
  scriptPhase,
  isScriptFirst,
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

  // Priority 1: an exam session with time left. Priority 2: a session whose time ran out.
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
      return {
        kind: "resume_exam",
        session: liveSession.session,
        remainingSec: liveSession.remainingSec,
        ...meta,
      };
    }
    const expired = withRemaining[0];
    const meta = resolveSessionMeta(expired.session, playableLessons);
    return {
      kind: "expired_exam",
      session: expired.session,
      ...meta,
    };
  }

  // Priority 3: the script, as long as it goes before everything else
  const scriptAction = isScriptFirst && scriptPhase ? buildScriptAction(scriptPhase) : null;
  if (scriptAction) return scriptAction;

  // Priority 4: Earliest unlocked, unpassed phase exam
  if (readyPhaseExams.length > 0) {
    const targetPhase = readyPhaseExams[0];
    const lastLessonInPhase = targetPhase.lessons[targetPhase.lessons.length - 1];
    return {
      kind: "phase_exam",
      phase: targetPhase.phase,
      examKey: targetPhase.phaseExamKey,
      needsRemediation: targetPhase.phaseExamNeedsRemediation,
      remediationTargetLessonId: lastLessonInPhase?.id ?? "",
      secondaryLesson,
    };
  }

  // Priority 5: Earliest unlocked chapter ready for exam or remediation
  const resolveChapterExam = (chapters: LessonWithProgress[]): LearningNextAction | null => {
    const lesson = chapters.find((l) => !(chapterLocks[l.id]?.isLocked ?? false));
    if (!lesson) return null;
    return {
      kind: lesson.chapterState === "needs_remediation" ? "remediate_exam" : "chapter_exam",
      lesson,
      examKey: `chapter_${lesson.id}`,
      secondaryLesson,
      lockNoteNl: chapterExamLockNoteNl,
    };
  };
  const chapterExam = resolveChapterExam(pendingChapterExams);
  if (chapterExam) return chapterExam;

  // Priority 6: Earliest unlocked in-progress lesson, then earliest unlocked upcoming lesson
  if (playableLessons.length > 0) {
    const nextLesson =
      pathLessons.find(
        (l) => l.chapterState === "in_progress" && !(chapterLocks[l.id]?.isLocked ?? false)
      ) ??
      pathLessons.find(
        (l) => l.chapterState === "upcoming" && !(chapterLocks[l.id]?.isLocked ?? false)
      ) ??
      null;

    if (nextLesson) {
      return {
        kind: "lesson",
        lesson: nextLesson,
        phase: findLearningPhaseForOrder(nextLesson.orderIndex),
      };
    }
  }

  // Priority 7: the exam of a chapter that known words finished, now that no lesson is left
  const knownChapterExam = resolveChapterExam(knownChapterExams);
  if (knownChapterExam) return knownChapterExam;

  // Priority 8: Course completed (all phase exams passed, chapters may be skipped)
  if (playableLessons.length > 0) {
    const beforeStartChapters = phases
      .flatMap((p) => p.lessons)
      .filter((l) => l.displayStatus === "before_start").length;
    return {
      kind: "completed",
      passedChapters: playableLessons.filter((l) => l.chapterState === "passed").length,
      skippedChapters: sumPhases((p) => p.skippedChapters),
      resumedChapters: sumPhases((p) => p.resumedChapters),
      ...(beforeStartChapters > 0 && { beforeStartChapters }),
      totalChapters: playableLessons.length,
      passedPhases: phases.filter((p) => p.phaseExamPassed).length,
      totalPhases: phases.length,
      refreshLesson: pickWeakestPassedLesson(playableLessons),
      firstSkippedLesson:
        phases.flatMap((p) => p.lessons).find((l) => l.displayStatus === "skipped") ?? null,
    };
  }

  return null;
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

  if (primaryAction?.kind === "script_lesson" && primaryAction.alternative) {
    // The letters belong to the chapter that goes on after them.
    targetPhaseId = resolveActiveTarget(
      primaryAction.alternative,
      phases,
      scriptPhase
    ).targetPhaseId;
  } else if (primaryAction) {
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
      case "script_phase_exam":
        activePhaseExamKey = primaryAction.examKey;
        break;
      case "completed":
        targetPhaseId = phases[phases.length - 1]?.phase.id ?? null;
        break;
    }
  }

  return { activeLessonId, activePhaseExamKey, targetPhaseId };
}

import { useCallback, useEffect, useMemo } from "react";
import {
  markProgressBackupDirty,
  scheduleDeferredProgressBackupSync,
} from "../../../core/backup/progressBackupService";
import { examRepository, lessonRepository } from "../../../core/db/repositories";
import { triggerNotificationHaptic } from "../../../core/utils/hapticsUtils";
import { ExamType } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { markChapterResumedIfSkipped } from "../../../engine/chapterResume";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import {
  buildReplacementQuestion,
  evaluateExam,
  ExamAnswer,
  ExamEvaluation,
  ExamQuestion,
  generateChapterExam,
  generatePhaseExam,
  isDialogueExamQuestion,
} from "../../../engine/examEngine";
import { getDisplayPhaseNumber, LEARNING_PHASES } from "../../../engine/learningPathMeta";
import type { LearningProgressSnapshot } from "../../../engine/learningProgress";
import { readLearningProgress } from "../../../engine/learningProgressReader";
import { recordLessonCompletion } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { checkExamAccess, parseStrictExamKey } from "../examAccessGuard";
import { persistExamAnswers } from "../model/examAnswerPersister";
import { tryRestoreExamSession } from "../model/examSessionRestore";
import { InitialExamSessionState, useExamSession } from "./useExamSession";

function resolveTargetLessonId(examType: ExamType, targetId: string): string {
  if (examType === "chapter") return targetId;
  const phase = LEARNING_PHASES.find((p) => p.id === Number(targetId));
  return phase ? lessonRepository.getLatestLessonIdForPhase(phase.minOrder, phase.maxOrder) : "";
}

interface InitialPart2ExamState extends InitialExamSessionState<
  ExamQuestion,
  ExamAnswer,
  ExamEvaluation
> {
  targetLessonId: string;
}

function initPart2ExamState(
  examKey: string,
  parsed: ReturnType<typeof parseStrictExamKey>,
  entryProgress: LearningProgressSnapshot | undefined
): InitialPart2ExamState {
  const now = Date.now();
  const empty: InitialPart2ExamState = {
    sessionId: `${examKey}::${now}`,
    needsRemediationGate: false,
    lockMessageNl: null,
    examTitle: "Toets",
    targetLessonId: "",
    questions: [],
    answers: [],
    currentIndex: 0,
    leaveWarnings: 0,
    startedAt: now,
    timeLimitSec: 240,
    remainingSec: 240,
    evaluation: null,
    abortReason: null,
    shouldPersistInitial: false,
    shouldFinalizeInitial: false,
    shouldClearCorruptSession: false,
  };

  if (!parsed) return empty;

  const existingResult = examRepository.getResult(examKey);
  const activeSession = examRepository.getActiveSession(examKey);
  const targetLessonId = resolveTargetLessonId(parsed.examType, parsed.targetId);

  if (existingResult?.needsRemediation && !activeSession) {
    return {
      ...empty,
      needsRemediationGate: true,
      targetLessonId,
      examTitle:
        parsed.examType === "chapter"
          ? "Hoofdstuktoets"
          : `Fasetoets ${getDisplayPhaseNumber(Number(parsed.targetId))}`,
    };
  }

  let hadCorruptSession = false;
  if (activeSession) {
    const restored = tryRestoreExamSession<ExamQuestion, ExamAnswer, ExamEvaluation>(
      activeSession,
      evaluateExam,
      now
    );
    if (restored) {
      return {
        ...empty,
        ...restored,
        sessionId: `${examKey}::resumed::${activeSession.startedAt}`,
        targetLessonId,
        examTitle:
          parsed.examType === "chapter"
            ? "Hoofdstuktoets (hervat)"
            : `Fasetoets ${getDisplayPhaseNumber(Number(parsed.targetId))} (hervat)`,
        shouldPersistInitial: false,
      };
    }
    hadCorruptSession = true;
  }

  const access = checkExamAccess(parsed, entryProgress ?? readLearningProgress());
  if (!access.allowed) {
    return {
      ...empty,
      targetLessonId,
      lockMessageNl: access.lockMessageNl ?? "Deze toets is nog vergrendeld.",
      shouldClearCorruptSession: hadCorruptSession,
    };
  }

  const generated =
    parsed.examType === "chapter"
      ? generateChapterExam(parsed.targetId, existingResult?.attempts ?? 0)
      : generatePhaseExam(Number(parsed.targetId), existingResult?.attempts ?? 0);

  if (!generated || generated.questions.length === 0) {
    return { ...empty, targetLessonId, shouldClearCorruptSession: hadCorruptSession };
  }

  return {
    ...empty,
    sessionId: `${examKey}::new::${now}`,
    examTitle: generated.title,
    targetLessonId: generated.targetLessonId,
    questions: generated.questions,
    startedAt: now,
    timeLimitSec: generated.timeLimitSec,
    remainingSec: generated.timeLimitSec,
    shouldPersistInitial: true,
    shouldClearCorruptSession: hadCorruptSession,
  };
}

/** `entryProgress` is what the entry screen just read, so the access check need not read it again. */
export function useExamController(examKey: string, entryProgress?: LearningProgressSnapshot) {
  const parsed = useMemo(() => parseStrictExamKey(examKey), [examKey]);
  // The result before this attempt: `recordOutcome` never takes a passed exam away.
  const isRepeat = useMemo(() => Boolean(examRepository.getResult(examKey)?.passed), [examKey]);

  const persistOutcome = useCallback(
    async (
      finalQuestions: ExamQuestion[],
      finalAnswers: ExamAnswer[],
      finalEval: ExamEvaluation
    ) => {
      if (!parsed) return;
      if (parsed.examType === "chapter" && finalAnswers.length > 0) {
        markChapterResumedIfSkipped(parsed.targetId);
      }
      examRepository.recordOutcome({
        examKey,
        examType: parsed.examType,
        passed: finalEval.passed,
        scorePct: finalEval.totalPct,
        missedWordIds:
          finalEval.missedWordIds.length > 0
            ? finalEval.missedWordIds
            : finalQuestions
                .filter((q) => !isDialogueExamQuestion(q))
                .slice(0, 5)
                .map((q) => q.word.id),
      });

      await persistExamAnswers(parsed.examType, finalQuestions, finalAnswers);

      if (finalEval.passed) {
        triggerNotificationHaptic("success");
        try {
          await recordLessonCompletion(40);
          useAppStore.getState().triggerPendingLevelUp();
        } catch {}
      } else {
        triggerNotificationHaptic("error");
        useAppStore.getState().setPostSessionOffersArmed(false);
        markProgressBackupDirty();
        scheduleDeferredProgressBackupSync();
      }
    },
    [examKey, parsed]
  );

  const session = useExamSession<
    ExamQuestion,
    ExamAnswer,
    boolean,
    ExamEvaluation,
    InitialPart2ExamState
  >({
    sessionKey: examKey,
    examKey,
    examType: parsed?.examType ?? null,
    isPersisted: Boolean(parsed),
    initSession: () => initPart2ExamState(examKey, parsed, entryProgress),
    evaluate: evaluateExam,
    buildAnswer: (curQ, isCorrect, responseTimeMs, timedOut) => ({
      questionId: curQ.id,
      wordId: isDialogueExamQuestion(curQ) ? curQ.sentence.id : curQ.word.id,
      pillar: curQ.pillar,
      isCorrect: !timedOut && isCorrect,
      responseTimeMs,
      timedOut,
    }),
    timeoutInput: false,
    buildReplacement: (curQ, allQuestions) => {
      if (!parsed) return curQ;
      return buildReplacementQuestion(curQ, allQuestions, parsed.examType, parsed.targetId);
    },
    persistOutcome,
    abortDialogMessageNl: isRepeat
      ? "Als je nu stopt, blijft je eerdere resultaat staan."
      : "Als je nu stopt, telt deze poging als niet gehaald en moet je eerst je fouten oefenen voordat je opnieuw kunt starten.",
    abortReasonNl: "Toets voortijdig afgebroken.",
  });

  const { isActive, currentQuestion } = session;

  const handlePlayExamAudio = useCallback(() => {
    if (!currentQuestion) return;
    const source = isDialogueExamQuestion(currentQuestion)
      ? currentQuestion.sentence
      : currentQuestion.word;
    suraytAudio.playPronunciation(source.id, source.audioUrl, 1.0, source.audioAltUrl);
  }, [currentQuestion]);

  useEffect(() => {
    if (!isActive || !currentQuestion) return;
    const autoPlaySource = isDialogueExamQuestion(currentQuestion)
      ? currentQuestion.sentence
      : currentQuestion.type === "audio_only"
        ? currentQuestion.word
        : null;
    if (hasPlayableAudio(autoPlaySource)) {
      handlePlayExamAudio();
    }
  }, [currentQuestion, handlePlayExamAudio, isActive]);

  return {
    parsed,
    isRepeat,
    isActive: session.isActive,
    needsRemediationGate: session.needsRemediationGate,
    lockMessageNl: session.lockMessageNl,
    examTitle: session.examTitle,
    targetLessonId: session.initState.targetLessonId,
    questions: session.questions,
    currentIndex: session.currentIndex,
    currentQuestion: session.currentQuestion,
    leaveWarnings: session.leaveWarnings,
    startedAt: session.startedAt,
    timeLimitSec: session.timeLimitSec,
    warningBanner: session.warningBanner,
    evaluation: session.evaluation,
    abortReason: session.abortReason,
    outcomePersisted: session.outcomePersisted,
    submitAnswer: session.submitAnswer,
    replaceCurrentQuestion: session.replaceCurrentQuestion,
    handleBackgroundStrike: session.handleBackgroundStrike,
    handleShieldDismissed: session.handleShieldDismissed,
    markPendingTimerReset: session.markPendingTimerReset,
    confirmAbort: session.confirmAbort,
    handlePlayExamAudio,
  };
}

import { useCallback, useEffect, useMemo } from "react";
import {
  markProgressBackupDirty,
  scheduleDeferredProgressBackupSync,
} from "../../../core/backup/progressBackupService";
import { examRepository, lessonRepository } from "../../../core/db/repositories";
import { triggerNotificationHaptic } from "../../../core/utils/hapticsUtils";
import { ExamType } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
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
import { resolveLearningProgress } from "../../../engine/learningProgress";
import {
  recordDialogueAttempt,
  recordExerciseAttemptsBatch,
  recordLessonCompletion,
  RecordExerciseParams,
} from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { checkExamAccess, parseStrictExamKey } from "../examAccessGuard";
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
  parsed: ReturnType<typeof parseStrictExamKey>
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

  const progress = resolveLearningProgress(
    lessonRepository.getAllWithProgress(),
    examRepository.getAllResults(),
    examRepository.getActiveSessionSummaries()
  );
  const access = checkExamAccess(parsed, progress);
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

export function useExamController(examKey: string) {
  const parsed = useMemo(() => parseStrictExamKey(examKey), [examKey]);

  const persistOutcome = useCallback(
    async (
      finalQuestions: ExamQuestion[],
      finalAnswers: ExamAnswer[],
      finalEval: ExamEvaluation
    ) => {
      if (!parsed) return;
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

      const questionById = new Map(finalQuestions.map((q) => [q.id, q]));
      const wordAttempts: RecordExerciseParams[] = [];

      for (const ans of finalAnswers) {
        const q = questionById.get(ans.questionId);
        if (!q) continue;
        if (q.type === "dialogue_listen") {
          if (q.sentence) {
            try {
              await recordDialogueAttempt(ans.isCorrect, {
                sentenceId: q.sentence.id,
                responseTimeMs: Math.max(400, ans.responseTimeMs),
                xpReward: 0,
              });
            } catch {}
          }
          continue;
        }
        const skillPillar =
          q.pillar === "serto_reading"
            ? "serto_reading"
            : q.pillar === "listening"
              ? "listening"
              : "grammar_roots";
        wordAttempts.push({
          itemId: q.word.id,
          skillPillar,
          isCorrect: ans.isCorrect,
          responseTimeMs: Math.max(400, ans.responseTimeMs),
          isRetry: false,
        });
      }

      if (wordAttempts.length > 0) {
        try {
          await recordExerciseAttemptsBatch(wordAttempts);
        } catch {}
      }

      if (finalEval.passed) {
        triggerNotificationHaptic("success");
        try {
          await recordLessonCompletion(40);
          useAppStore.getState().triggerPendingLevelUp();
        } catch {}
      } else {
        triggerNotificationHaptic("error");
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
    initSession: () => initPart2ExamState(examKey, parsed),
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
    abortDialogMessageNl:
      "Als je nu stopt, telt deze poging als niet gehaald en moet je eerst je fouten oefenen voordat je opnieuw kunt starten.",
    abortReasonNl: "Toets voortijdig afgebroken.",
  });

  const { isActive, currentQuestion } = session;

  useEffect(() => {
    if (!isActive || !currentQuestion) return;
    if (isDialogueExamQuestion(currentQuestion)) {
      if (currentQuestion.sentence.audioUrl) {
        suraytAudio.playPronunciation(
          currentQuestion.sentence.id,
          currentQuestion.sentence.audioUrl,
          1.0
        );
      }
    } else if (currentQuestion.type === "audio_only" && currentQuestion.word.audioUrl) {
      suraytAudio.playPronunciation(currentQuestion.word.id, currentQuestion.word.audioUrl, 1.0);
    }
  }, [currentQuestion, isActive]);

  const handlePlayExamAudio = useCallback(() => {
    if (!currentQuestion) return;
    if (isDialogueExamQuestion(currentQuestion)) {
      suraytAudio.playPronunciation(
        currentQuestion.sentence.id,
        currentQuestion.sentence.audioUrl,
        1.0
      );
      return;
    }
    suraytAudio.playPronunciation(currentQuestion.word.id, currentQuestion.word.audioUrl, 1.0);
  }, [currentQuestion]);

  return {
    parsed,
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

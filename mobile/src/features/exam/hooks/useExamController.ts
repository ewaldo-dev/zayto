import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Alert } from "react-native";
import {
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../core/utils/hapticsUtils";
import { examRepository, lessonRepository } from "../../../core/db/repositories";
import { ExamType } from "../../../db/schema";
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
import { suraytAudio } from "../../../engine/audio";
import {
  recordDialogueAttempt,
  recordExerciseAttempt,
  recordLessonCompletion,
} from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { checkExamAccess, parseStrictExamKey } from "../examAccessGuard";

const PER_QUESTION_TIMEOUT_SEC = 30;

function resolveTargetLessonId(examType: ExamType, targetId: string): string {
  if (examType === "chapter") return targetId;
  const phase = LEARNING_PHASES.find((p) => p.id === Number(targetId));
  return phase ? lessonRepository.getLatestLessonIdForPhase(phase.minOrder, phase.maxOrder) : "";
}

interface InitialExamState {
  sessionId: string;
  needsRemediationGate: boolean;
  lockMessageNl: string | null;
  examTitle: string;
  targetLessonId: string;
  questions: ExamQuestion[];
  answers: ExamAnswer[];
  currentIndex: number;
  leaveWarnings: number;
  startedAt: number;
  timeLimitSec: number;
  remainingSec: number;
  evaluation: ExamEvaluation | null;
  abortReason: string | null;
  shouldPersistInitial: boolean;
  shouldFinalizeInitial: boolean;
}

function initExamSessionState(
  examKey: string,
  parsed: ReturnType<typeof parseStrictExamKey>
): InitialExamState {
  const now = Date.now();
  const empty: InitialExamState = {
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

  if (activeSession) {
    try {
      const restoredQ: ExamQuestion[] = JSON.parse(activeSession.questionsJson);
      const restoredA: ExamAnswer[] = JSON.parse(activeSession.answersJson);
      const elapsed = Math.floor((now - activeSession.startedAt) / 1000);
      const rem = Math.max(0, activeSession.timeLimitSec - elapsed);
      const expired = rem <= 0 || activeSession.currentIndex >= restoredQ.length;
      const forcedFailReason = rem <= 0 ? "De tijd voor deze toets is verlopen." : undefined;
      const initialEval = expired
        ? {
            ...evaluateExam(restoredQ, restoredA),
            passed: forcedFailReason ? false : evaluateExam(restoredQ, restoredA).passed,
          }
        : null;

      return {
        ...empty,
        sessionId: `${examKey}::resumed::${activeSession.startedAt}`,
        targetLessonId,
        examTitle:
          parsed.examType === "chapter"
            ? "Hoofdstuktoets (hervat)"
            : `Fasetoets ${getDisplayPhaseNumber(Number(parsed.targetId))} (hervat)`,
        questions: restoredQ,
        answers: restoredA,
        currentIndex: activeSession.currentIndex,
        leaveWarnings: activeSession.leaveWarnings,
        startedAt: activeSession.startedAt,
        timeLimitSec: activeSession.timeLimitSec,
        remainingSec: rem,
        evaluation: initialEval,
        abortReason: forcedFailReason ?? null,
        shouldPersistInitial: false,
        shouldFinalizeInitial: expired,
      };
    } catch {
      // Fall through to generate a fresh exam session if stored JSON is unreadable.
    }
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
    };
  }

  const generated =
    parsed.examType === "chapter"
      ? generateChapterExam(parsed.targetId, existingResult?.attempts ?? 0)
      : generatePhaseExam(Number(parsed.targetId), existingResult?.attempts ?? 0);

  if (!generated || generated.questions.length === 0) {
    return { ...empty, targetLessonId };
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
  };
}

export function useExamController(examKey: string) {
  const parsed = useMemo(() => parseStrictExamKey(examKey), [examKey]);

  const [trackedKey, setTrackedKey] = useState(examKey);
  const [initState, setInitState] = useState<InitialExamState>(() =>
    initExamSessionState(examKey, parsed)
  );
  const [questions, setQuestions] = useState<ExamQuestion[]>(initState.questions);
  const [answers, setAnswers] = useState<ExamAnswer[]>(initState.answers);
  const [currentIndex, setCurrentIndex] = useState(initState.currentIndex);
  const [leaveWarnings, setLeaveWarnings] = useState(initState.leaveWarnings);
  const [startedAt, setStartedAt] = useState<number>(initState.startedAt);
  const [timeLimitSec, setTimeLimitSec] = useState<number>(initState.timeLimitSec);
  const [remainingSec, setRemainingSec] = useState<number>(initState.remainingSec);

  const [warningBanner, setWarningBanner] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<ExamEvaluation | null>(initState.evaluation);
  const [abortReason, setAbortReason] = useState<string | null>(initState.abortReason);

  if (examKey !== trackedKey) {
    const nextInit = initExamSessionState(examKey, parsed);
    setTrackedKey(examKey);
    setInitState(nextInit);
    setQuestions(nextInit.questions);
    setAnswers(nextInit.answers);
    setCurrentIndex(nextInit.currentIndex);
    setLeaveWarnings(nextInit.leaveWarnings);
    setStartedAt(nextInit.startedAt);
    setTimeLimitSec(nextInit.timeLimitSec);
    setRemainingSec(nextInit.remainingSec);
    setWarningBanner(null);
    setEvaluation(nextInit.evaluation);
    setAbortReason(nextInit.abortReason);
  }

  const questionStartRef = useRef<number>(0);
  const isFinishedRef = useRef(initState.shouldFinalizeInitial);
  const persistedSessionIdRef = useRef<string | null>(null);
  const finalizedSessionIdRef = useRef<string | null>(null);
  const stateRef = useRef({
    questions,
    answers,
    currentIndex,
    leaveWarnings,
    startedAt,
    timeLimitSec,
  });

  useLayoutEffect(() => {
    stateRef.current = {
      questions,
      answers,
      currentIndex,
      leaveWarnings,
      startedAt,
      timeLimitSec,
    };
  });

  const persistProgress = useCallback(
    (
      nextQuestions: ExamQuestion[],
      nextAnswers: ExamAnswer[],
      nextIdx: number,
      nextWarnings: number,
      nextStartedAt: number,
      nextTimeLimit: number
    ) => {
      if (!parsed) return;
      examRepository.saveActiveSession({
        examKey,
        examType: parsed.examType,
        questionsJson: JSON.stringify(nextQuestions),
        answersJson: JSON.stringify(nextAnswers),
        currentIndex: nextIdx,
        leaveWarnings: nextWarnings,
        startedAt: nextStartedAt,
        timeLimitSec: nextTimeLimit,
        status: "in_progress",
      });
    },
    [examKey, parsed]
  );

  const persistExamOutcome = useCallback(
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

      for (const ans of finalAnswers) {
        const q = finalQuestions.find((item) => item.id === ans.questionId);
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
        try {
          await recordExerciseAttempt({
            itemId: q.word.id,
            skillPillar,
            isCorrect: ans.isCorrect,
            responseTimeMs: Math.max(400, ans.responseTimeMs),
            isRetry: false,
          });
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
      }
    },
    [examKey, parsed]
  );

  const finalizeExam = useCallback(
    async (
      finalQuestions: ExamQuestion[],
      finalAnswers: ExamAnswer[],
      forcedFailReason?: string
    ) => {
      if (isFinishedRef.current || !parsed) return;
      isFinishedRef.current = true;

      const evalResult = evaluateExam(finalQuestions, finalAnswers);
      const passed = forcedFailReason ? false : evalResult.passed;
      const finalEval: ExamEvaluation = { ...evalResult, passed };

      setAbortReason(forcedFailReason ?? null);
      setEvaluation(finalEval);
      await persistExamOutcome(finalQuestions, finalAnswers, finalEval);
    },
    [parsed, persistExamOutcome]
  );

  useEffect(() => {
    isFinishedRef.current = initState.shouldFinalizeInitial;
    questionStartRef.current = Date.now();

    if (
      initState.shouldPersistInitial &&
      initState.questions.length > 0 &&
      persistedSessionIdRef.current !== initState.sessionId
    ) {
      persistedSessionIdRef.current = initState.sessionId;
      persistProgress(initState.questions, [], 0, 0, initState.startedAt, initState.timeLimitSec);
    }

    if (
      initState.shouldFinalizeInitial &&
      initState.evaluation &&
      finalizedSessionIdRef.current !== initState.sessionId
    ) {
      finalizedSessionIdRef.current = initState.sessionId;
      void persistExamOutcome(initState.questions, initState.answers, initState.evaluation);
    }
  }, [initState, persistProgress, persistExamOutcome]);

  const submitAnswer = useCallback(
    (isCorrect: boolean, timedOut = false) => {
      if (isFinishedRef.current) return;
      const s = stateRef.current;
      const curQ = s.questions[s.currentIndex];
      if (!curQ) return;

      const nextAnswers: ExamAnswer[] = [
        ...s.answers,
        {
          questionId: curQ.id,
          wordId: isDialogueExamQuestion(curQ) ? curQ.sentence.id : curQ.word.id,
          pillar: curQ.pillar,
          isCorrect,
          responseTimeMs: Math.max(300, Date.now() - questionStartRef.current),
          timedOut,
        },
      ];
      const nextIdx = s.currentIndex + 1;

      triggerSelectionHaptic();
      setAnswers(nextAnswers);

      if (nextIdx >= s.questions.length) {
        finalizeExam(s.questions, nextAnswers);
      } else {
        setCurrentIndex(nextIdx);
        questionStartRef.current = Date.now();
        persistProgress(
          s.questions,
          nextAnswers,
          nextIdx,
          s.leaveWarnings,
          s.startedAt,
          s.timeLimitSec
        );
      }
    },
    [finalizeExam, persistProgress]
  );

  const replaceCurrentQuestion = useCallback(
    (reasonBanner: string, nextWarnings?: number) => {
      if (!parsed || isFinishedRef.current) return;
      const s = stateRef.current;
      const curQ = s.questions[s.currentIndex];
      if (!curQ) return;

      const replacement = buildReplacementQuestion(
        curQ,
        s.questions,
        parsed.examType,
        parsed.targetId
      );
      const updated = [...s.questions];
      updated[s.currentIndex] = replacement;
      setQuestions(updated);
      questionStartRef.current = Date.now();
      setWarningBanner(reasonBanner);

      persistProgress(
        updated,
        s.answers,
        s.currentIndex,
        nextWarnings ?? s.leaveWarnings,
        s.startedAt,
        s.timeLimitSec
      );
    },
    [parsed, persistProgress]
  );

  const handleBackgroundStrike = useCallback(() => {
    if (isFinishedRef.current) return;
    const s = stateRef.current;
    const nextWarnings = s.leaveWarnings + 1;
    setLeaveWarnings(nextWarnings);

    if (nextWarnings >= 2) {
      finalizeExam(
        s.questions,
        s.answers,
        "Je hebt de toets te vaak verlaten. Deze poging telt als niet gehaald."
      );
      return;
    }

    replaceCurrentQuestion(
      "Je hebt de app verlaten. Deze vraag is vervangen. Bij een tweede keer wordt de toets afgebroken.",
      nextWarnings
    );
  }, [finalizeExam, replaceCurrentQuestion]);

  const confirmAbort = useCallback(() => {
    Alert.alert(
      "Toets afbreken?",
      "Als je nu stopt, telt deze poging als niet gehaald en moet je eerst je fouten oefenen voordat je opnieuw kunt starten.",
      [
        { text: "Doorgaan met toets", style: "cancel" },
        {
          text: "Afbreken",
          style: "destructive",
          onPress: () => {
            const s = stateRef.current;
            finalizeExam(s.questions, s.answers, "Toets voortijdig afgebroken.");
          },
        },
      ]
    );
  }, [finalizeExam]);

  const loading = false;
  const isActive = !initState.needsRemediationGate && !evaluation && questions.length > 0;
  const currentQuestion = questions[currentIndex] ?? null;

  useEffect(() => {
    if (!isActive) return;
    const interval = setInterval(() => {
      if (isFinishedRef.current) return;
      const s = stateRef.current;
      const rem = Math.max(0, s.timeLimitSec - Math.floor((Date.now() - s.startedAt) / 1000));
      setRemainingSec(rem);
      if (rem <= 0) {
        finalizeExam(s.questions, s.answers, "De tijd voor deze toets is verlopen.");
        return;
      }
      if ((Date.now() - questionStartRef.current) / 1000 >= PER_QUESTION_TIMEOUT_SEC) {
        submitAnswer(false, true);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isActive, finalizeExam, submitAnswer]);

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

  const handlePlayExamAudio = () => {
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
  };

  return {
    parsed,
    loading,
    isActive,
    needsRemediationGate: initState.needsRemediationGate,
    lockMessageNl: initState.lockMessageNl,
    examTitle: initState.examTitle,
    targetLessonId: initState.targetLessonId,
    questions,
    currentIndex,
    currentQuestion,
    remainingSec,
    warningBanner,
    evaluation,
    abortReason,
    submitAnswer,
    replaceCurrentQuestion,
    handleBackgroundStrike,
    confirmAbort,
    handlePlayExamAudio,
  };
}

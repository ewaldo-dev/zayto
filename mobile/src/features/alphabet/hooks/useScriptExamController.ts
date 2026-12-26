import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Alert } from "react-native";
import {
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../core/utils/hapticsUtils";
import {
  AlphabetLetterItem,
  alphabetRepository,
  AlphabetVowelItem,
  examRepository,
  studyContentRepository,
} from "../../../core/db/repositories";
import { suraytAudio } from "../../../engine/audio";
import { recordExerciseAttemptsBatch, recordLessonCompletion } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import {
  buildScriptReplacementQuestion,
  evaluateScriptExam,
  generateScriptPhaseExam,
  generateScriptPlacementExam,
  SCRIPT_PHASE_EXAM_KEY,
  ScriptExamAnswer,
  ScriptExamEvaluation,
  ScriptExamMode,
  ScriptExamQuestion,
} from "../engine/scriptExamEngine";
import { SCRIPT_LESSONS } from "../engine/scriptCurriculum";

const PER_QUESTION_TIMEOUT_SEC = 30;

interface InitialScriptExamState {
  sessionId: string;
  needsRemediationGate: boolean;
  lockMessageNl: string | null;
  examTitle: string;
  questions: ScriptExamQuestion[];
  answers: ScriptExamAnswer[];
  currentIndex: number;
  leaveWarnings: number;
  startedAt: number;
  timeLimitSec: number;
  remainingSec: number;
  evaluation: ScriptExamEvaluation | null;
  abortReason: string | null;
  shouldPersistInitial: boolean;
  shouldFinalizeInitial: boolean;
}

function initScriptExamState(
  mode: ScriptExamMode,
  letters: AlphabetLetterItem[],
  vowels: AlphabetVowelItem[],
  silentMode: boolean
): InitialScriptExamState {
  const isPhaseMode = mode === "phase";
  const examKey = isPhaseMode ? SCRIPT_PHASE_EXAM_KEY : "placement_script";
  const now = Date.now();
  const base: InitialScriptExamState = {
    sessionId: `${examKey}::${now}`,
    needsRemediationGate: false,
    lockMessageNl: null,
    examTitle: isPhaseMode ? "Fasetoets 1: Het schrift" : "Diagnostische plaatsingstoets",
    questions: [],
    answers: [],
    currentIndex: 0,
    leaveWarnings: 0,
    startedAt: now,
    timeLimitSec: 300,
    remainingSec: 300,
    evaluation: null,
    abortReason: null,
    shouldPersistInitial: false,
    shouldFinalizeInitial: false,
  };

  if (isPhaseMode) {
    const existingResult = examRepository.getResult(SCRIPT_PHASE_EXAM_KEY);
    const activeSession = examRepository.getActiveSession(SCRIPT_PHASE_EXAM_KEY);

    if (existingResult?.needsRemediation && !activeSession) {
      return {
        ...base,
        needsRemediationGate: true,
      };
    }

    if (activeSession) {
      try {
        const restoredQ: ScriptExamQuestion[] = JSON.parse(activeSession.questionsJson);
        const restoredA: ScriptExamAnswer[] = JSON.parse(activeSession.answersJson);
        const elapsed = Math.floor((now - activeSession.startedAt) / 1000);
        const rem = Math.max(0, activeSession.timeLimitSec - elapsed);
        const expired = rem <= 0 || activeSession.currentIndex >= restoredQ.length;
        const forcedFailReason = rem <= 0 ? "De tijd voor deze toets is verlopen." : undefined;
        const rawEval = expired ? evaluateScriptExam(restoredQ, restoredA, mode) : null;
        const initialEval = rawEval
          ? { ...rawEval, passed: forcedFailReason ? false : rawEval.passed }
          : null;

        return {
          ...base,
          sessionId: `${examKey}::resumed::${activeSession.startedAt}`,
          examTitle: "Fasetoets 1: Het schrift (hervat)",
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

    const progressMap = studyContentRepository.getScriptLessonProgress();
    const completedCount = SCRIPT_LESSONS.filter(
      (l) => progressMap[l.id]?.status === "completed"
    ).length;
    const alreadyPassed = Boolean(existingResult?.passed);
    if (!alreadyPassed && completedCount < SCRIPT_LESSONS.length) {
      return {
        ...base,
        lockMessageNl: `Rond eerst alle ${SCRIPT_LESSONS.length} schriftlessen af om Fasetoets 1 vrij te spelen.`,
      };
    }
  }

  const generated = isPhaseMode
    ? generateScriptPhaseExam(letters, vowels, { silentMode })
    : generateScriptPlacementExam(letters, vowels, { silentMode });

  return {
    ...base,
    sessionId: `${examKey}::new::${now}`,
    examTitle: generated.titleNl,
    questions: generated.questions,
    startedAt: now,
    timeLimitSec: generated.timeLimitSec,
    remainingSec: generated.timeLimitSec,
    shouldPersistInitial: isPhaseMode,
  };
}

export function useScriptExamController(mode: ScriptExamMode) {
  const isPhaseMode = mode === "phase";
  const examKey = isPhaseMode ? SCRIPT_PHASE_EXAM_KEY : "placement_script";
  const silentMode = useAppStore((s) => s.reviewSilentMode);

  const letters = useMemo(() => alphabetRepository.getAllLetters("syriac"), []);
  const vowels = useMemo(() => alphabetRepository.getAllVowels(), []);

  const [trackedMode, setTrackedMode] = useState(mode);
  const [initState, setInitState] = useState<InitialScriptExamState>(() =>
    initScriptExamState(mode, letters, vowels, silentMode)
  );
  const [questions, setQuestions] = useState<ScriptExamQuestion[]>(initState.questions);
  const [answers, setAnswers] = useState<ScriptExamAnswer[]>(initState.answers);
  const [currentIndex, setCurrentIndex] = useState(initState.currentIndex);
  const [leaveWarnings, setLeaveWarnings] = useState(initState.leaveWarnings);
  const [startedAt, setStartedAt] = useState<number>(initState.startedAt);
  const [timeLimitSec, setTimeLimitSec] = useState<number>(initState.timeLimitSec);
  const [remainingSec, setRemainingSec] = useState<number>(initState.remainingSec);
  const [warningBanner, setWarningBanner] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<ScriptExamEvaluation | null>(initState.evaluation);
  const [abortReason, setAbortReason] = useState<string | null>(initState.abortReason);

  if (mode !== trackedMode) {
    const nextInit = initScriptExamState(mode, letters, vowels, silentMode);
    setTrackedMode(mode);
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
      nextQuestions: ScriptExamQuestion[],
      nextAnswers: ScriptExamAnswer[],
      nextIdx: number,
      nextWarnings: number,
      nextStartedAt: number,
      nextTimeLimit: number
    ) => {
      if (!isPhaseMode) return;
      examRepository.saveActiveSession({
        examKey,
        examType: "script_phase",
        questionsJson: JSON.stringify(nextQuestions),
        answersJson: JSON.stringify(nextAnswers),
        currentIndex: nextIdx,
        leaveWarnings: nextWarnings,
        startedAt: nextStartedAt,
        timeLimitSec: nextTimeLimit,
        status: "in_progress",
      });
    },
    [examKey, isPhaseMode]
  );

  const persistExamOutcome = useCallback(
    async (
      finalQuestions: ScriptExamQuestion[],
      finalAnswers: ScriptExamAnswer[],
      finalEval: ScriptExamEvaluation
    ) => {
      if (isPhaseMode) {
        const missedIds =
          finalEval.missedItemIds.length > 0
            ? finalEval.missedItemIds
            : finalQuestions.slice(0, 5).map((q) => q.itemId);

        examRepository.recordOutcome({
          examKey: SCRIPT_PHASE_EXAM_KEY,
          examType: "script_phase",
          passed: finalEval.passed,
          scorePct: finalEval.totalPct,
          missedWordIds: missedIds,
        });
      } else {
        studyContentRepository.recordAlphabetQuizScore(finalEval.totalPct);
        if (finalEval.passed) {
          studyContentRepository.setScriptPhaseSkipped(true);
          examRepository.recordOutcome({
            examKey: SCRIPT_PHASE_EXAM_KEY,
            examType: "script_phase",
            passed: true,
            scorePct: finalEval.totalPct,
            missedWordIds: [],
          });
        } else if (finalEval.creditedLessonIds.length > 0) {
          for (const lessonId of finalEval.creditedLessonIds) {
            studyContentRepository.recordScriptLessonCompletion(lessonId, 80, 80);
          }
        }
      }

      try {
        await recordExerciseAttemptsBatch(
          finalAnswers.map((ans) => ({
            itemId: ans.itemId,
            itemType: ans.itemType,
            skillPillar: ans.skillPillar,
            isCorrect: ans.isCorrect,
            responseTimeMs: Math.max(400, ans.responseTimeMs),
            isRetry: false,
          }))
        );
      } catch {}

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
    [isPhaseMode]
  );

  const finalizeExam = useCallback(
    async (
      finalQuestions: ScriptExamQuestion[],
      finalAnswers: ScriptExamAnswer[],
      forcedFailReason?: string
    ) => {
      if (isFinishedRef.current) return;
      isFinishedRef.current = true;

      const evalResult = evaluateScriptExam(finalQuestions, finalAnswers, mode);
      const passed = forcedFailReason ? false : evalResult.passed;
      const finalEval: ScriptExamEvaluation = { ...evalResult, passed };

      setAbortReason(forcedFailReason ?? null);
      setEvaluation(finalEval);
      await persistExamOutcome(finalQuestions, finalAnswers, finalEval);
    },
    [mode, persistExamOutcome]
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
    (selectedOptionId: string | null, timedOut = false) => {
      if (isFinishedRef.current) return;
      const s = stateRef.current;
      const curQ = s.questions[s.currentIndex];
      if (!curQ) return;

      const isCorrect = !timedOut && selectedOptionId === curQ.correctOptionId;
      const nextAnswers: ScriptExamAnswer[] = [
        ...s.answers,
        {
          questionId: curQ.id,
          itemId: curQ.itemId,
          itemType: curQ.itemType,
          pillar: curQ.pillar,
          skillPillar: curQ.skillPillar,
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
      if (isFinishedRef.current) return;
      const s = stateRef.current;
      const curQ = s.questions[s.currentIndex];
      if (!curQ) return;

      const replacement = buildScriptReplacementQuestion(curQ, s.questions, letters, vowels, {
        silentMode,
      });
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
    [letters, vowels, silentMode, persistProgress]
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
      isPhaseMode
        ? "Als je nu stopt, telt deze poging als niet gehaald en moet je eerst je fouten oefenen voordat je opnieuw kunt starten."
        : "Als je nu stopt, wordt de plaatsingstoets afgebroken zonder vrijstelling.",
      [
        { text: "Doorgaan met toets", style: "cancel" },
        {
          text: "Afbreken",
          style: "destructive",
          onPress: () => {
            const s = stateRef.current;
            finalizeExam(s.questions, s.answers, "Je hebt de toets voortijdig afgebroken.");
          },
        },
      ]
    );
  }, [finalizeExam, isPhaseMode]);

  const loading = false;
  const isRunning =
    !initState.needsRemediationGate &&
    !initState.lockMessageNl &&
    !evaluation &&
    questions.length > 0;

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => {
      const s = stateRef.current;
      const elapsed = Math.floor((Date.now() - s.startedAt) / 1000);
      const rem = Math.max(0, s.timeLimitSec - elapsed);
      setRemainingSec(rem);
      if (rem <= 0) {
        finalizeExam(s.questions, s.answers, "De tijd voor deze toets is verlopen.");
        return;
      }
      const qElapsedSec = Math.floor((Date.now() - questionStartRef.current) / 1000);
      if (qElapsedSec >= PER_QUESTION_TIMEOUT_SEC) {
        submitAnswer(null, true);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isRunning, finalizeExam, submitAnswer]);

  const currentQuestion = questions[currentIndex] ?? null;

  useEffect(() => {
    if (!isRunning || !currentQuestion || silentMode) return;
    if (
      currentQuestion.type === "audio_to_serto" &&
      (currentQuestion.audioUrl || currentQuestion.audioAltUrl)
    ) {
      suraytAudio.playPronunciation(
        currentQuestion.id,
        currentQuestion.audioUrl,
        1.0,
        currentQuestion.audioAltUrl
      );
    }
  }, [isRunning, currentQuestion, silentMode]);

  const playQuestionAudio = useCallback(() => {
    if (!currentQuestion) return;
    if (!currentQuestion.audioUrl && !currentQuestion.audioAltUrl) return;
    suraytAudio.playPronunciation(
      currentQuestion.id,
      currentQuestion.audioUrl,
      1.0,
      currentQuestion.audioAltUrl
    );
  }, [currentQuestion]);

  return {
    loading,
    needsRemediationGate: initState.needsRemediationGate,
    lockMessageNl: initState.lockMessageNl,
    examTitle: initState.examTitle,
    questions,
    currentQuestion,
    currentIndex,
    remainingSec,
    warningBanner,
    evaluation,
    abortReason,
    isRunning,
    submitAnswer,
    replaceCurrentQuestion,
    handleBackgroundStrike,
    confirmAbort,
    playQuestionAudio,
  };
}

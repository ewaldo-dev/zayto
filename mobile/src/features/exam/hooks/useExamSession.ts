import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import { examRepository } from "../../../core/db/repositories";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { ExamType } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";

export const PER_QUESTION_TIMEOUT_SEC = 30;

export interface InitialExamSessionState<
  TQuestion extends { id: string },
  TAnswer,
  TEvaluation extends { passed: boolean },
> {
  sessionId: string;
  needsRemediationGate: boolean;
  lockMessageNl: string | null;
  examTitle: string;
  questions: TQuestion[];
  answers: TAnswer[];
  currentIndex: number;
  leaveWarnings: number;
  startedAt: number;
  timeLimitSec: number;
  remainingSec: number;
  evaluation: TEvaluation | null;
  abortReason: string | null;
  shouldPersistInitial: boolean;
  shouldFinalizeInitial: boolean;
  shouldClearCorruptSession?: boolean;
}

export interface UseExamSessionConfig<
  TQuestion extends { id: string },
  TAnswer,
  TAnswerInput,
  TEvaluation extends { passed: boolean },
  TInit extends InitialExamSessionState<TQuestion, TAnswer, TEvaluation>,
> {
  sessionKey: string;
  examKey: string;
  examType: ExamType | null;
  isPersisted: boolean;
  initSession: () => TInit;
  evaluate: (questions: TQuestion[], answers: TAnswer[]) => TEvaluation;
  buildAnswer: (
    question: TQuestion,
    input: TAnswerInput,
    responseTimeMs: number,
    timedOut: boolean
  ) => TAnswer;
  timeoutInput: TAnswerInput;
  buildReplacement: (current: TQuestion, allQuestions: TQuestion[]) => TQuestion;
  persistOutcome: (
    questions: TQuestion[],
    answers: TAnswer[],
    evaluation: TEvaluation
  ) => Promise<void>;
  abortDialogMessageNl: string;
  abortReasonNl: string;
}

interface LiveSessionSnapshot<TQuestion extends { id: string }, TAnswer> {
  sessionKey: string;
  sessionId: string;
  examKey: string;
  examType: ExamType | null;
  isPersisted: boolean;
  questions: TQuestion[];
  answers: TAnswer[];
  currentIndex: number;
  leaveWarnings: number;
  startedAt: number;
  timeLimitSec: number;
}

/**
 * Shared proctored exam session state machine for Part 1 (script/placement) and
 * Part 2 (chapter/phase) exams. Enforces synchronous stateRef updates, per-question
 * double-submit guards with replacement nonce, 30s per-question timeout, 2-strike
 * background termination, corrupt-session cleanup, and audio teardown.
 */
export function useExamSession<
  TQuestion extends { id: string },
  TAnswer,
  TAnswerInput,
  TEvaluation extends { passed: boolean },
  TInit extends InitialExamSessionState<TQuestion, TAnswer, TEvaluation>,
>(config: UseExamSessionConfig<TQuestion, TAnswer, TAnswerInput, TEvaluation, TInit>) {
  const { sessionKey, examKey, examType, isPersisted } = config;

  const [state, setState] = useState<{
    sessionKey: string;
    initState: TInit;
    questions: TQuestion[];
    answers: TAnswer[];
    currentIndex: number;
    leaveWarnings: number;
    startedAt: number;
    timeLimitSec: number;
    remainingSec: number;
    warningBanner: string | null;
    evaluation: TEvaluation | null;
    abortReason: string | null;
  }>(() => {
    const initial = config.initSession();
    return {
      sessionKey,
      initState: initial,
      questions: initial.questions,
      answers: initial.answers,
      currentIndex: initial.currentIndex,
      leaveWarnings: initial.leaveWarnings,
      startedAt: initial.startedAt,
      timeLimitSec: initial.timeLimitSec,
      remainingSec: initial.remainingSec,
      warningBanner: null,
      evaluation: initial.evaluation,
      abortReason: initial.abortReason,
    };
  });

  const adapterRef = useRef(config);
  useEffect(() => {
    adapterRef.current = config;
  });

  const activeSessionKeyRef = useRef<string>(sessionKey);
  const questionStartRef = useRef<number>(Date.now());
  const isFinishedRef = useRef<boolean>(state.initState.shouldFinalizeInitial);
  const lastSubmittedQuestionKeyRef = useRef<string | null>(null);
  const replaceNonceRef = useRef<number>(0);
  const renderedIndexRef = useRef<number>(state.currentIndex);
  const clearedSessionIdRef = useRef<string | null>(null);
  const persistedSessionIdRef = useRef<string | null>(null);
  const finalizedSessionIdRef = useRef<string | null>(null);

  const stateRef = useRef<LiveSessionSnapshot<TQuestion, TAnswer>>({
    sessionKey,
    sessionId: state.initState.sessionId,
    examKey,
    examType,
    isPersisted,
    questions: state.questions,
    answers: state.answers,
    currentIndex: state.currentIndex,
    leaveWarnings: state.leaveWarnings,
    startedAt: state.startedAt,
    timeLimitSec: state.timeLimitSec,
  });

  useLayoutEffect(() => {
    renderedIndexRef.current = state.currentIndex;
  }, [state.currentIndex, state.sessionKey]);

  const persistProgress = useCallback(
    (
      targetExamKey: string,
      targetExamType: ExamType | null,
      persistFlag: boolean,
      nextQuestions: TQuestion[],
      nextAnswers: TAnswer[],
      nextIdx: number,
      nextWarnings: number,
      nextStartedAt: number,
      nextTimeLimit: number
    ) => {
      if (!persistFlag || !targetExamType) return;
      examRepository.saveActiveSession({
        examKey: targetExamKey,
        examType: targetExamType,
        questionsJson: JSON.stringify(nextQuestions),
        answersJson: JSON.stringify(nextAnswers),
        currentIndex: nextIdx,
        leaveWarnings: nextWarnings,
        startedAt: nextStartedAt,
        timeLimitSec: nextTimeLimit,
        status: "in_progress",
      });
    },
    []
  );

  const safePersistOutcome = useCallback(
    async (finalQuestions: TQuestion[], finalAnswers: TAnswer[], finalEval: TEvaluation) => {
      try {
        await adapterRef.current.persistOutcome(finalQuestions, finalAnswers, finalEval);
      } catch (err) {
        console.warn("Failed to persist exam outcome:", err);
      }
    },
    []
  );

  const finalizeExam = useCallback(
    async (
      finalQuestions: TQuestion[],
      finalAnswers: TAnswer[],
      forcedFailReason?: string
    ) => {
      if (isFinishedRef.current) return;
      if (activeSessionKeyRef.current !== adapterRef.current.sessionKey) return;
      isFinishedRef.current = true;
      suraytAudio.stop();

      const evalResult = adapterRef.current.evaluate(finalQuestions, finalAnswers);
      const passed = forcedFailReason ? false : evalResult.passed;
      const finalEval: TEvaluation = { ...evalResult, passed };

      setState((prev) => ({
        ...prev,
        abortReason: forcedFailReason ?? null,
        evaluation: finalEval,
      }));
      await safePersistOutcome(finalQuestions, finalAnswers, finalEval);
    },
    [safePersistOutcome]
  );

  // Re-initialize atomically when sessionKey changes (never inside render).
  useEffect(() => {
    if (state.sessionKey === sessionKey) return;
    const nextInit = adapterRef.current.initSession();
    setState({
      sessionKey,
      initState: nextInit,
      questions: nextInit.questions,
      answers: nextInit.answers,
      currentIndex: nextInit.currentIndex,
      leaveWarnings: nextInit.leaveWarnings,
      startedAt: nextInit.startedAt,
      timeLimitSec: nextInit.timeLimitSec,
      remainingSec: nextInit.remainingSec,
      warningBanner: null,
      evaluation: nextInit.evaluation,
      abortReason: nextInit.abortReason,
    });
  }, [sessionKey, state.sessionKey]);

  const isSessionAligned = state.sessionKey === sessionKey;
  const isActive =
    isSessionAligned &&
    !state.initState.needsRemediationGate &&
    !state.initState.lockMessageNl &&
    !state.evaluation &&
    state.questions.length > 0;

  // Combined lifecycle effect: sync refs, clear corrupt row first, then persist fresh or finalize expired.
  useEffect(() => {
    if (!isSessionAligned) return;
    const init = state.initState;

    activeSessionKeyRef.current = sessionKey;
    isFinishedRef.current = init.shouldFinalizeInitial;
    questionStartRef.current = Date.now();
    lastSubmittedQuestionKeyRef.current = null;
    replaceNonceRef.current = 0;
    stateRef.current = {
      sessionKey,
      sessionId: init.sessionId,
      examKey,
      examType,
      isPersisted,
      questions: init.questions,
      answers: init.answers,
      currentIndex: init.currentIndex,
      leaveWarnings: init.leaveWarnings,
      startedAt: init.startedAt,
      timeLimitSec: init.timeLimitSec,
    };

    if (init.shouldClearCorruptSession && clearedSessionIdRef.current !== init.sessionId) {
      clearedSessionIdRef.current = init.sessionId;
      examRepository.clearActiveSession(examKey);
    }

    const canPersistInitial =
      init.shouldPersistInitial &&
      isPersisted &&
      !init.needsRemediationGate &&
      !init.lockMessageNl &&
      !init.evaluation &&
      init.questions.length > 0;

    if (canPersistInitial && persistedSessionIdRef.current !== init.sessionId) {
      persistedSessionIdRef.current = init.sessionId;
      persistProgress(
        examKey,
        examType,
        isPersisted,
        init.questions,
        [],
        0,
        0,
        init.startedAt,
        init.timeLimitSec
      );
    }

    if (
      init.shouldFinalizeInitial &&
      init.evaluation &&
      finalizedSessionIdRef.current !== init.sessionId
    ) {
      finalizedSessionIdRef.current = init.sessionId;
      suraytAudio.stop();
      void safePersistOutcome(init.questions, init.answers, init.evaluation);
    }
  }, [
    examKey,
    examType,
    isPersisted,
    isSessionAligned,
    persistProgress,
    safePersistOutcome,
    sessionKey,
    state.initState,
  ]);

  useEffect(() => {
    return () => {
      suraytAudio.stop();
    };
  }, []);

  const submitAnswer = useCallback(
    (input: TAnswerInput, timedOut = false) => {
      if (isFinishedRef.current) return;
      if (activeSessionKeyRef.current !== adapterRef.current.sessionKey) return;
      const s = stateRef.current;
      if (s.currentIndex !== renderedIndexRef.current) return;
      const curQ = s.questions[s.currentIndex];
      if (!curQ) return;

      const submitKey = `${s.sessionId}:${s.currentIndex}:${curQ.id}:${replaceNonceRef.current}`;
      if (lastSubmittedQuestionKeyRef.current === submitKey) return;
      lastSubmittedQuestionKeyRef.current = submitKey;

      const responseTimeMs = Math.max(300, Date.now() - questionStartRef.current);
      const answer = adapterRef.current.buildAnswer(curQ, input, responseTimeMs, timedOut);
      const nextAnswers = [...s.answers, answer];
      const nextIdx = s.currentIndex + 1;

      stateRef.current = {
        ...s,
        answers: nextAnswers,
        currentIndex: nextIdx,
      };

      triggerSelectionHaptic();

      if (nextIdx >= s.questions.length) {
        setState((prev) => ({
          ...prev,
          answers: nextAnswers,
          warningBanner: null,
        }));
        void finalizeExam(s.questions, nextAnswers);
      } else {
        questionStartRef.current = Date.now();
        setState((prev) => ({
          ...prev,
          answers: nextAnswers,
          currentIndex: nextIdx,
          warningBanner: null,
        }));
        persistProgress(
          s.examKey,
          s.examType,
          s.isPersisted,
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
      if (activeSessionKeyRef.current !== adapterRef.current.sessionKey) return;
      const s = stateRef.current;
      if (s.currentIndex !== renderedIndexRef.current) return;
      const curQ = s.questions[s.currentIndex];
      if (!curQ) return;

      const replacement = adapterRef.current.buildReplacement(curQ, s.questions);
      const updated = [...s.questions];
      updated[s.currentIndex] = replacement;
      const resolvedWarnings = nextWarnings ?? s.leaveWarnings;

      replaceNonceRef.current += 1;
      questionStartRef.current = Date.now();
      stateRef.current = {
        ...s,
        questions: updated,
        leaveWarnings: resolvedWarnings,
      };

      setState((prev) => ({
        ...prev,
        questions: updated,
        leaveWarnings: resolvedWarnings,
        warningBanner: reasonBanner,
      }));

      persistProgress(
        s.examKey,
        s.examType,
        s.isPersisted,
        updated,
        s.answers,
        s.currentIndex,
        resolvedWarnings,
        s.startedAt,
        s.timeLimitSec
      );
    },
    [persistProgress]
  );

  const handleBackgroundStrike = useCallback(() => {
    if (isFinishedRef.current) return;
    if (activeSessionKeyRef.current !== adapterRef.current.sessionKey) return;
    const s = stateRef.current;
    const nextWarnings = s.leaveWarnings + 1;

    stateRef.current = {
      ...s,
      leaveWarnings: nextWarnings,
    };
    setState((prev) => ({
      ...prev,
      leaveWarnings: nextWarnings,
    }));

    if (nextWarnings >= 2) {
      void finalizeExam(
        s.questions,
        s.answers,
        "Je hebt de toets te vaak verlaten. Deze poging telt als niet gehaald."
      );
      return;
    }

    replaceCurrentQuestion(
      "Je hebt de app verlaten. Deze vraag is vervangen (waarschuwing 1/2).",
      nextWarnings
    );
  }, [finalizeExam, replaceCurrentQuestion]);

  const confirmAbort = useCallback(() => {
    Alert.alert("Toets afbreken?", adapterRef.current.abortDialogMessageNl, [
      { text: "Doorgaan met toets", style: "cancel" },
      {
        text: "Afbreken",
        style: "destructive",
        onPress: () => {
          const s = stateRef.current;
          void finalizeExam(s.questions, s.answers, adapterRef.current.abortReasonNl);
        },
      },
    ]);
  }, [finalizeExam]);

  useEffect(() => {
    if (!isActive) return;
    const interval = setInterval(() => {
      if (isFinishedRef.current) return;
      if (activeSessionKeyRef.current !== adapterRef.current.sessionKey) return;
      const s = stateRef.current;
      const elapsed = Math.max(0, Math.floor((Date.now() - s.startedAt) / 1000));
      const rem = Math.max(0, s.timeLimitSec - elapsed);
      setState((prev) => (prev.remainingSec === rem ? prev : { ...prev, remainingSec: rem }));
      if (rem <= 0) {
        void finalizeExam(s.questions, s.answers, "De tijd voor deze toets is verlopen.");
        return;
      }
      if ((Date.now() - questionStartRef.current) / 1000 >= PER_QUESTION_TIMEOUT_SEC) {
        submitAnswer(adapterRef.current.timeoutInput, true);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isActive, finalizeExam, submitAnswer]);

  const currentQuestion = state.questions[state.currentIndex] ?? null;

  return {
    loading: false,
    isActive,
    initState: state.initState,
    needsRemediationGate: state.initState.needsRemediationGate,
    lockMessageNl: state.initState.lockMessageNl,
    examTitle: state.initState.examTitle,
    questions: state.questions,
    answers: state.answers,
    currentIndex: state.currentIndex,
    currentQuestion,
    leaveWarnings: state.leaveWarnings,
    remainingSec: state.remainingSec,
    warningBanner: state.warningBanner,
    evaluation: state.evaluation,
    abortReason: state.abortReason,
    submitAnswer,
    replaceCurrentQuestion,
    handleBackgroundStrike,
    confirmAbort,
  };
}

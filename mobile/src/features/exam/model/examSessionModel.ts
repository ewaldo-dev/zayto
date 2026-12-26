import { ExamType } from "../../../db/schema";

export const PER_QUESTION_TIMEOUT_SEC = 30;

export function computeRemainingSec(
  startedAt: number,
  timeLimitSec: number,
  now: number = Date.now()
): number {
  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000));
  return Math.max(0, timeLimitSec - elapsed);
}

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
  /**
   * Optional domain hook invoked when an exam is forcibly failed (abort, timeout,
   * or 2 background strikes) so side-effect fields such as `creditedLessonIds`
   * can be cleared cleanly.
   */
  onForceFail?: (evaluation: TEvaluation) => TEvaluation;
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

export interface LiveSessionSnapshot<TQuestion extends { id: string }, TAnswer> {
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

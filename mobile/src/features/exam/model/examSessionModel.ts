import type { ExamLevel } from "../../../core/config/examLevelOptions";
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

/** Passing stays the goal, so an easier mark is only offered to a learner who is stuck. */
export function canChangeExamLevelAfterResult(input: {
  /** Null while the attempt is running. */
  passed: boolean | null;
  isRepeat: boolean;
  examLevel: ExamLevel;
  /** Stored attempts, including this one. */
  attempts: number;
}): boolean {
  return (
    input.passed === false &&
    !input.isRepeat &&
    input.examLevel !== "lenient" &&
    input.attempts >= 2
  );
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
  /** Fixed for the whole attempt, also when the setting changes in between. */
  examLevel: ExamLevel;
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
  evaluate: (questions: TQuestion[], answers: TAnswer[], level: ExamLevel) => TEvaluation;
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
    evaluation: TEvaluation,
    level: ExamLevel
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
  examLevel: ExamLevel;
  questions: TQuestion[];
  answers: TAnswer[];
  currentIndex: number;
  leaveWarnings: number;
  startedAt: number;
  timeLimitSec: number;
}

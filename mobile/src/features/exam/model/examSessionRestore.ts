import { PersistedExamSession } from "../../../core/db/repositories";

export interface RestoredExamSession<
  TQuestion extends { id: string },
  TAnswer,
  TEvaluation extends { passed: boolean },
> {
  questions: TQuestion[];
  answers: TAnswer[];
  currentIndex: number;
  leaveWarnings: number;
  startedAt: number;
  timeLimitSec: number;
  remainingSec: number;
  evaluation: TEvaluation | null;
  abortReason: string | null;
  shouldFinalizeInitial: boolean;
}

const TIMEOUT_ABORT_REASON_NL = "De tijd voor deze toets is verlopen.";

function isValidQuestionItem(item: unknown): item is { id: string } {
  if (typeof item !== "object" || item === null) return false;
  const candidate = item as { id?: unknown };
  return typeof candidate.id === "string" && candidate.id.trim().length > 0;
}

/**
 * Pure, validated parser for persisted `exam_sessions` rows.
 * Returns `null` on corrupt JSON or inconsistent indices/lengths so callers
 * can clear the broken row and fall back cleanly without auto-failing.
 */
export function tryRestoreExamSession<
  TQuestion extends { id: string },
  TAnswer,
  TEvaluation extends { passed: boolean },
>(
  activeSession: PersistedExamSession,
  evaluate: (questions: TQuestion[], answers: TAnswer[]) => TEvaluation,
  now: number = Date.now()
): RestoredExamSession<TQuestion, TAnswer, TEvaluation> | null {
  if (
    !Number.isFinite(activeSession.startedAt) ||
    !Number.isFinite(activeSession.timeLimitSec) ||
    activeSession.timeLimitSec <= 0 ||
    !Number.isInteger(activeSession.currentIndex) ||
    activeSession.currentIndex < 0 ||
    !Number.isInteger(activeSession.leaveWarnings) ||
    activeSession.leaveWarnings < 0
  ) {
    return null;
  }

  let parsedQuestions: unknown;
  let parsedAnswers: unknown;
  try {
    parsedQuestions = JSON.parse(activeSession.questionsJson);
    parsedAnswers = JSON.parse(activeSession.answersJson);
  } catch {
    return null;
  }

  if (!Array.isArray(parsedQuestions) || parsedQuestions.length === 0) {
    return null;
  }
  if (!parsedQuestions.every(isValidQuestionItem)) {
    return null;
  }
  if (!Array.isArray(parsedAnswers)) {
    return null;
  }
  if (parsedAnswers.length > parsedQuestions.length) {
    return null;
  }
  if (
    activeSession.currentIndex > parsedQuestions.length ||
    activeSession.currentIndex > parsedAnswers.length
  ) {
    return null;
  }

  const questions = parsedQuestions as TQuestion[];
  const answers = parsedAnswers as TAnswer[];
  const elapsed = Math.max(0, Math.floor((now - activeSession.startedAt) / 1000));
  const remainingSec = Math.max(0, activeSession.timeLimitSec - elapsed);
  const expired = remainingSec <= 0 || activeSession.currentIndex >= questions.length;
  const forcedFailReason = remainingSec <= 0 ? TIMEOUT_ABORT_REASON_NL : null;

  let evaluation: TEvaluation | null = null;
  if (expired) {
    const rawEval = evaluate(questions, answers);
    evaluation = forcedFailReason ? { ...rawEval, passed: false } : rawEval;
  }

  return {
    questions,
    answers,
    currentIndex: activeSession.currentIndex,
    leaveWarnings: activeSession.leaveWarnings,
    startedAt: activeSession.startedAt,
    timeLimitSec: activeSession.timeLimitSec,
    remainingSec,
    evaluation,
    abortReason: forcedFailReason,
    shouldFinalizeInitial: expired,
  };
}

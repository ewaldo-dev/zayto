import type { ExamLevel } from "../../../core/config/examLevelOptions";
import { PersistedExamSession } from "../../../core/db/repositories";
import { computeRemainingSec } from "./examSessionModel";

export interface RestoredExamSession<
  TQuestion extends { id: string },
  TAnswer,
  TEvaluation extends { passed: boolean },
> {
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
  shouldFinalizeInitial: boolean;
}

const TIMEOUT_ABORT_REASON_NL = "De tijd voor deze toets is verlopen.";

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidQuestionItem(item: unknown): item is { id: string; type: string; pillar: string } {
  if (typeof item !== "object" || item === null) return false;
  const candidate = item as { id?: unknown; type?: unknown; pillar?: unknown };
  return (
    isNonEmptyString(candidate.id) &&
    isNonEmptyString(candidate.type) &&
    isNonEmptyString(candidate.pillar)
  );
}

function isValidAnswerItem(item: unknown): item is { questionId: string; isCorrect: boolean } {
  if (typeof item !== "object" || item === null) return false;
  const candidate = item as { questionId?: unknown; isCorrect?: unknown };
  return isNonEmptyString(candidate.questionId) && typeof candidate.isCorrect === "boolean";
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
  evaluate: (questions: TQuestion[], answers: TAnswer[], level: ExamLevel) => TEvaluation,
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
  if (!Array.isArray(parsedAnswers) || !parsedAnswers.every(isValidAnswerItem)) {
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

  const questions = parsedQuestions as unknown as TQuestion[];
  const answers = parsedAnswers as unknown as TAnswer[];
  const remainingSec = computeRemainingSec(
    activeSession.startedAt,
    activeSession.timeLimitSec,
    now
  );
  const allAnswered = activeSession.currentIndex >= questions.length;
  const expired = remainingSec <= 0 || allAnswered;
  const forcedFailReason = remainingSec <= 0 && !allAnswered ? TIMEOUT_ABORT_REASON_NL : null;

  let evaluation: TEvaluation | null = null;
  if (expired) {
    const rawEval = evaluate(questions, answers, activeSession.examLevel);
    evaluation = forcedFailReason ? { ...rawEval, passed: false } : rawEval;
  }

  return {
    examLevel: activeSession.examLevel,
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

import { ExamType } from "../../../db/schema";
import {
  ExamAnswer,
  ExamPillar,
  ExamQuestion,
  isDialogueExamQuestion,
  isWordExamQuestion,
} from "../../../engine/examEngine";
import {
  recordDialogueAttempt,
  recordExerciseAttemptsBatch,
  RecordExerciseParams,
  recordPhaseExamActivity,
} from "../../../engine/tracker";

const MIN_RESPONSE_MS = 400;

const SKILL_BY_EXAM_PILLAR: Record<ExamPillar, RecordExerciseParams["skillPillar"]> = {
  serto_reading: "serto_reading",
  listening: "listening",
  production: "grammar_roots",
};

function pairAnswers(questions: readonly ExamQuestion[], answers: readonly ExamAnswer[]) {
  const questionById = new Map(questions.map((q) => [q.id, q]));
  return answers.flatMap((answer) => {
    const question = questionById.get(answer.questionId);
    const responseTimeMs = Math.max(MIN_RESPONSE_MS, answer.responseTimeMs);
    return question ? [{ question, isCorrect: answer.isCorrect, responseTimeMs }] : [];
  });
}

/**
 * A phase exam decides where the learner is, never what they know (ADR-025): it only books
 * activity. A chapter exam counts as practice and does update words and sentences.
 */
export async function persistExamAnswers(
  examType: ExamType,
  questions: readonly ExamQuestion[],
  answers: readonly ExamAnswer[]
): Promise<void> {
  const pairs = pairAnswers(questions, answers);

  if (examType === "phase") {
    try {
      await recordPhaseExamActivity({
        correctCount: pairs.filter((p) => p.isCorrect).length,
        correctWordCount: pairs.filter((p) => p.isCorrect && isWordExamQuestion(p.question)).length,
        responseTimeMs: pairs.reduce((sum, p) => sum + p.responseTimeMs, 0),
      });
    } catch {}
    return;
  }

  const wordAttempts: RecordExerciseParams[] = [];
  for (const { question, isCorrect, responseTimeMs } of pairs) {
    if (isDialogueExamQuestion(question)) {
      try {
        await recordDialogueAttempt(isCorrect, {
          sentenceId: question.sentence.id,
          responseTimeMs,
          xpReward: 0,
        });
      } catch {}
      continue;
    }
    if (!isWordExamQuestion(question)) continue;
    wordAttempts.push({
      itemId: question.word.id,
      skillPillar: SKILL_BY_EXAM_PILLAR[question.pillar],
      isCorrect,
      responseTimeMs,
      isRetry: false,
    });
  }

  if (wordAttempts.length > 0) {
    try {
      await recordExerciseAttemptsBatch(wordAttempts);
    } catch {}
  }
}

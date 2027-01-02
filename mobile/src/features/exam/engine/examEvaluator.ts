import {
  type ExamLevel,
  getRequiredCorrect,
  getRequiredPillarCorrect,
} from "../../../core/config/examLevelOptions";
import {
  ExamAnswer,
  ExamEvaluation,
  ExamPillar,
  ExamQuestion,
  isWordExamQuestion,
  PillarScore,
} from "../../../engine/examEngine";

const PILLAR_LABELS: Record<ExamPillar, string> = {
  serto_reading: "Serto lezen",
  listening: "Luisteren",
  production: "Productie",
};

/**
 * Conjunctive scoring for chapter and phase exams.
 * Passed when the total reaches the count of the exam level AND every tested pillar reaches half.
 * Percentages are rounded, so they are for display only.
 */
export function evaluateExam(
  questions: ExamQuestion[],
  answers: ExamAnswer[],
  level: ExamLevel
): ExamEvaluation {
  const answerByQ = new Map<string, ExamAnswer>();
  for (const a of answers) {
    answerByQ.set(a.questionId, a);
  }

  const pillars: ExamPillar[] = ["serto_reading", "listening", "production"];
  const pillarTotals: Record<ExamPillar, { correct: number; total: number }> = {
    serto_reading: { correct: 0, total: 0 },
    listening: { correct: 0, total: 0 },
    production: { correct: 0, total: 0 },
  };

  let totalCorrect = 0;
  const missedWordSet = new Set<string>();
  const missedQuestions: ExamQuestion[] = [];

  for (const q of questions) {
    const ans = answerByQ.get(q.id);
    const ok = Boolean(ans?.isCorrect);
    pillarTotals[q.pillar].total += 1;
    if (ok) {
      totalCorrect += 1;
      pillarTotals[q.pillar].correct += 1;
    } else {
      missedQuestions.push(q);
      if (isWordExamQuestion(q)) {
        missedWordSet.add(q.word.id);
      }
    }
  }

  const totalQuestions = questions.length;
  const totalPct = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

  const examScriptMode = questions[0]?.examScriptMode;
  const pillarScores: PillarScore[] = pillars.map((p) => {
    const { correct, total } = pillarTotals[p];
    const pct = total > 0 ? Math.round((correct / total) * 100) : 100;
    const isWithoutMinimum = examScriptMode === "mixed_few" && p === "serto_reading";
    return {
      pillar: p,
      label: examScriptMode && p === "production" ? "Zelf maken" : PILLAR_LABELS[p],
      correct,
      total,
      pct,
      passed: isWithoutMinimum || correct >= getRequiredPillarCorrect(total),
      ...(isWithoutMinimum && { hasMinimum: false }),
    };
  });

  const passed =
    totalQuestions > 0 &&
    totalCorrect >= getRequiredCorrect(level, totalQuestions) &&
    pillarScores.every((p) => p.passed);

  return {
    totalCorrect,
    totalQuestions,
    totalPct,
    passed,
    pillarScores,
    missedWordIds: Array.from(missedWordSet),
    missedQuestions,
    ...(examScriptMode && { examScriptMode }),
  };
}

import { ChapterState, ExamResultRow, LessonWithProgress } from "../../../src/core/db/repositories";

export function makeLesson(
  orderIndex: number,
  overrides: Partial<LessonWithProgress> = {}
): LessonWithProgress {
  const id = `lesson_${String(orderIndex).padStart(2, "0")}`;
  const totalWords = overrides.totalWords ?? 10;
  const learnedWords = overrides.learnedWords ?? 0;
  const progressPercent =
    overrides.progressPercent ??
    (totalWords > 0 ? Math.round((learnedWords / totalWords) * 100) : 0);
  const examPassed = overrides.examPassed ?? false;
  const needsRemediation = overrides.needsRemediation ?? false;

  let chapterState: ChapterState = "upcoming";
  if (examPassed) {
    chapterState = "passed";
  } else if (totalWords > 0 && learnedWords >= totalWords) {
    chapterState = needsRemediation ? "needs_remediation" : "ready_for_exam";
  } else if (learnedWords > 0) {
    chapterState = "in_progress";
  }

  return {
    id,
    slug: `les-${orderIndex}`,
    titleNl: `Les ${orderIndex}`,
    titleSuraytLat: `Suryoyo ${orderIndex}`,
    titleSuraytSerto: "ܫܠܳܡܐ",
    locationTheme: "Midyat",
    orderIndex,
    coursePart: orderIndex <= 16 ? 1 : 2,
    sourceSection: orderIndex <= 16 ? `1.${orderIndex}` : `2.${orderIndex - 16}`,
    descriptionNl: "Testles",
    totalWords,
    learnedWords,
    knownFromEarlier: 0,
    masteredWords: 0,
    progressPercent,
    examPassed,
    bestExamScore: examPassed ? 90 : null,
    needsRemediation,
    hasAttemptedExam: overrides.hasAttemptedExam ?? (examPassed || needsRemediation),
    chapterState,
    isResumed: false,
    ...overrides,
  };
}

export function makeCourse16(
  overridesByOrder: Record<number, Partial<LessonWithProgress>> = {}
): LessonWithProgress[] {
  return Array.from({ length: 16 }, (_, idx) => {
    const order = idx + 1;
    return makeLesson(order, overridesByOrder[order]);
  });
}

export function makeExamResult(
  examKey: string,
  overrides: Partial<ExamResultRow> = {}
): ExamResultRow {
  return {
    examKey,
    examType: examKey.startsWith("phase_") ? "phase" : "chapter",
    passed: true,
    bestScore: 85,
    attempts: 1,
    needsRemediation: false,
    remediationWordIds: [],
    passedAt: 1000,
    passedLevel: null,
    ...overrides,
  };
}

import {
  type ExamLevel,
  formatExamLevelResultNl,
  getRequiredCorrect,
  getRequiredPillarCorrect,
} from "../../../core/config/examLevelOptions";

export interface ExamPillarScoreInput {
  pillar: string;
  label: string;
  correct: number;
  total: number;
  pct: number;
  /** False when this part only counts in the total. */
  hasMinimum?: boolean;
}

/** What the evaluations of both exam engines have in common. */
export interface ExamScoreInput {
  totalCorrect: number;
  totalQuestions: number;
  totalPct: number;
  passed: boolean;
  pillarScores: readonly ExamPillarScoreInput[];
}

/** "neutral" is neither good nor bad: not tested, stopped early, or not ticked off yet. */
export type ExamScoreState = "passed" | "failed" | "neutral";

export interface ExamTotalRow {
  correct: number;
  total: number;
  state: ExamScoreState;
  noteNl: string;
}

export interface ExamScoreRow extends ExamPillarScoreInput {
  state: ExamScoreState;
  noteNl?: string;
  accessibilityLabelNl: string;
}

export function formatScoreNl(correct: number, total: number): string {
  return `${correct} van de ${total}`;
}

/** A pillar without questions or without a minimum is never too low. */
function isPillarTooLow({ correct, total, hasMinimum }: ExamPillarScoreInput): boolean {
  return hasMinimum !== false && total > 0 && correct < getRequiredPillarCorrect(total);
}

function toMidSentenceNl(label: string): string {
  return label.startsWith("Serto") ? label : label.toLowerCase();
}

/** Why an exam failed, or undefined after a pass or when a banner already names the reason. */
export function buildExamFailReasonNl(
  score: ExamScoreInput,
  level: ExamLevel,
  isAborted: boolean
): string | undefined {
  if (score.passed || isAborted) return undefined;

  const { totalCorrect, totalQuestions } = score;
  const required = getRequiredCorrect(level, totalQuestions);
  const lowPillars = score.pillarScores.filter(isPillarTooLow);
  const [low] = lowPillars;

  if (totalCorrect >= required) {
    if (lowPillars.length > 1) {
      return `Je totaal is goed, maar bij ${lowPillars.length} onderdelen had je minder dan de helft goed.`;
    }
    if (!low) return undefined;
    const lowNl = toMidSentenceNl(low.label);
    return `Je totaal is goed, maar bij ${lowNl} had je ${formatScoreNl(low.correct, low.total)} goed. Je hebt er ${getRequiredPillarCorrect(low.total)} nodig.`;
  }

  const totalNl = `Je had ${formatScoreNl(totalCorrect, totalQuestions)} goed. Je hebt er ${required} nodig`;
  if (!low) return `${totalNl}.`;
  if (lowPillars.length > 1) return `${totalNl}, en bij elk onderdeel minstens de helft.`;
  const requiredNl = formatScoreNl(getRequiredPillarCorrect(low.total), low.total);
  return `${totalNl}, en bij ${toMidSentenceNl(low.label)} minstens ${requiredNl}.`;
}

/** The total has its own state: it can be good while a section failed the exam. */
export function buildExamTotalRow(
  score: ExamScoreInput,
  level: ExamLevel,
  isAborted: boolean
): ExamTotalRow {
  const { totalCorrect, totalQuestions, totalPct, passed } = score;
  const isEnough = totalCorrect >= getRequiredCorrect(level, totalQuestions);
  return {
    correct: totalCorrect,
    total: totalQuestions,
    state: !isEnough ? "failed" : isAborted ? "neutral" : "passed",
    noteNl: `${totalPct}% goed, ${formatExamLevelResultNl(level, totalQuestions, passed)}`,
  };
}

export function buildExamScoreRows(pillarScores: readonly ExamPillarScoreInput[]): ExamScoreRow[] {
  return pillarScores.map((score) => {
    const { label, correct, total } = score;
    if (total <= 0) {
      return { ...score, state: "neutral", accessibilityLabelNl: `${label}: Niet getoetst` };
    }
    const scoreNl = `${label}: ${formatScoreNl(correct, total)} goed`;
    if (score.hasMinimum === false) {
      const noteNl = "Telt alleen mee in je totaal";
      return { ...score, state: "neutral", noteNl, accessibilityLabelNl: `${scoreNl}. ${noteNl}` };
    }
    if (!isPillarTooLow(score)) {
      return { ...score, state: "passed", accessibilityLabelNl: `${scoreNl}, gehaald` };
    }
    const required = getRequiredPillarCorrect(total);
    return {
      ...score,
      state: "failed",
      noteNl: `Nodig: ${required}`,
      accessibilityLabelNl: `${scoreNl}, ${required} nodig, niet gehaald`,
    };
  });
}

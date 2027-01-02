import { and, eq } from "drizzle-orm";
import {
  examResults,
  ExamResultDbRow,
  examSessions,
  ExamSessionStatus,
  ExamType,
} from "../../../db/schema";
import {
  DEFAULT_EXAM_LEVEL,
  type ExamLevel,
  isExamLevel,
  isStricterExamLevel,
} from "../../config/examLevelOptions";
import { CHAPTER_EXAM_QUESTION_COUNT, getPhaseExamSize } from "../../../engine/examSize";
import { BaseRepository, type SuraytDrizzleDb } from "./BaseRepository";

export interface ExamResultRow {
  examKey: string;
  examType: ExamType;
  passed: boolean;
  bestScore: number;
  attempts: number;
  needsRemediation: boolean;
  remediationWordIds: string[];
  passedAt: number | null;
  /** Null when not passed, or passed at 80% before levels existed. */
  passedLevel: ExamLevel | null;
}

export interface PersistedExamSession {
  examKey: string;
  examType: ExamType;
  questionsJson: string;
  answersJson: string;
  currentIndex: number;
  leaveWarnings: number;
  startedAt: number;
  timeLimitSec: number;
  status: ExamSessionStatus;
  /** Fixed at the start, so a later change of the setting never moves the pass mark. */
  examLevel: ExamLevel;
}

export interface ActiveExamSessionSummary {
  examKey: string;
  examType: ExamType;
  currentIndex: number;
  totalQuestions: number;
  leaveWarnings: number;
  startedAt: number;
  timeLimitSec: number;
  status: ExamSessionStatus;
}

/** An old pass without a level was at 80%, so only the strict level is an improvement on it. */
function resolvePassedLevel(
  existing: ExamResultRow | null,
  passed: boolean,
  level: ExamLevel
): ExamLevel | null {
  if (!passed) return existing?.passedLevel ?? null;
  if (!existing?.passed) return level;
  if (!existing.passedLevel) return level === "strict" ? level : null;
  return isStricterExamLevel(level, existing.passedLevel) ? level : existing.passedLevel;
}

export class ExamRepository extends BaseRepository {
  private mapResult(row: ExamResultDbRow): ExamResultRow {
    let remIds: string[] = [];
    try {
      remIds = JSON.parse(row.remediationWordIdsJson || "[]");
    } catch {
      remIds = [];
    }
    return {
      examKey: row.examKey,
      examType: row.examType,
      passed: Boolean(row.passed),
      bestScore: row.bestScore,
      attempts: row.attempts,
      needsRemediation: Boolean(row.needsRemediation),
      remediationWordIds: remIds,
      passedAt: row.passedAt ?? null,
      passedLevel: isExamLevel(row.passedLevel) ? row.passedLevel : null,
    };
  }

  getResult(examKey: string): ExamResultRow | null {
    const row = this.db.select().from(examResults).where(eq(examResults.examKey, examKey)).get();
    return row ? this.mapResult(row) : null;
  }

  getAllResults(): Record<string, ExamResultRow> {
    const rows = this.db.select().from(examResults).all();
    const map: Record<string, ExamResultRow> = {};
    for (const r of rows) {
      const mapped = this.mapResult(r);
      map[mapped.examKey] = mapped;
    }
    return map;
  }

  recordOutcome(params: {
    examKey: string;
    examType: ExamType;
    passed: boolean;
    /** The level of this attempt, not the current setting. */
    level: ExamLevel;
    scorePct: number;
    missedWordIds: string[];
  }): ExamResultRow {
    const existing = this.getResult(params.examKey);

    const nextPassed = Boolean(existing?.passed || params.passed);
    const nextBest = Math.max(existing?.bestScore ?? 0, params.scorePct);
    const nextAttempts = (existing?.attempts ?? 0) + 1;
    const needsRemediation = !nextPassed;
    const remediationIds = nextPassed ? [] : params.missedWordIds;
    const passedAt = params.passed
      ? (existing?.passedAt ?? Date.now())
      : (existing?.passedAt ?? null);
    const passedLevel = resolvePassedLevel(existing, params.passed, params.level);

    this.db
      .insert(examResults)
      .values({
        examKey: params.examKey,
        examType: params.examType,
        passed: nextPassed ? 1 : 0,
        bestScore: nextBest,
        attempts: nextAttempts,
        needsRemediation: needsRemediation ? 1 : 0,
        remediationWordIdsJson: JSON.stringify(remediationIds),
        passedAt,
        passedLevel,
      })
      .onConflictDoUpdate({
        target: examResults.examKey,
        set: {
          passed: nextPassed ? 1 : 0,
          bestScore: nextBest,
          attempts: nextAttempts,
          needsRemediation: needsRemediation ? 1 : 0,
          remediationWordIdsJson: JSON.stringify(remediationIds),
          passedAt,
          passedLevel,
        },
      })
      .run();

    this.clearActiveSession(params.examKey);

    return {
      examKey: params.examKey,
      examType: params.examType,
      passed: nextPassed,
      bestScore: nextBest,
      attempts: nextAttempts,
      needsRemediation,
      remediationWordIds: remediationIds,
      passedAt,
      passedLevel,
    };
  }

  clearRemediation(examKey: string, db: SuraytDrizzleDb = this.db): void {
    db.update(examResults)
      .set({
        needsRemediation: 0,
        remediationWordIdsJson: "[]",
      })
      .where(eq(examResults.examKey, examKey))
      .run();
  }

  getActiveSession(examKey: string): PersistedExamSession | null {
    const row = this.db
      .select()
      .from(examSessions)
      .where(and(eq(examSessions.examKey, examKey), eq(examSessions.status, "in_progress")))
      .get();

    if (!row) return null;
    return {
      examKey: row.examKey,
      examType: row.examType,
      questionsJson: row.questionsJson,
      answersJson: row.answersJson,
      currentIndex: row.currentIndex,
      leaveWarnings: row.leaveWarnings,
      startedAt: row.startedAt,
      timeLimitSec: row.timeLimitSec,
      status: row.status,
      examLevel: isExamLevel(row.examLevel) ? row.examLevel : DEFAULT_EXAM_LEVEL,
    };
  }

  getActiveSessionSummaries(): ActiveExamSessionSummary[] {
    const rows = this.db
      .select({
        examKey: examSessions.examKey,
        examType: examSessions.examType,
        questionsJson: examSessions.questionsJson,
        currentIndex: examSessions.currentIndex,
        leaveWarnings: examSessions.leaveWarnings,
        startedAt: examSessions.startedAt,
        timeLimitSec: examSessions.timeLimitSec,
        status: examSessions.status,
      })
      .from(examSessions)
      .where(eq(examSessions.status, "in_progress"))
      .all();

    return rows.map((row) => {
      let totalQuestions =
        row.examType === "phase" ? getPhaseExamSize().questionCount : CHAPTER_EXAM_QUESTION_COUNT;
      try {
        const parsed = JSON.parse(row.questionsJson);
        if (Array.isArray(parsed) && parsed.length > 0) {
          totalQuestions = parsed.length;
        }
      } catch {
        // Fallback to default question count
      }
      return {
        examKey: row.examKey,
        examType: row.examType,
        currentIndex: row.currentIndex,
        totalQuestions,
        leaveWarnings: row.leaveWarnings,
        startedAt: row.startedAt,
        timeLimitSec: row.timeLimitSec,
        status: row.status,
      };
    });
  }

  saveActiveSession(session: PersistedExamSession): void {
    this.db
      .insert(examSessions)
      .values({
        examKey: session.examKey,
        examType: session.examType,
        questionsJson: session.questionsJson,
        answersJson: session.answersJson,
        currentIndex: session.currentIndex,
        leaveWarnings: session.leaveWarnings,
        startedAt: session.startedAt,
        timeLimitSec: session.timeLimitSec,
        status: session.status,
        examLevel: session.examLevel,
      })
      .onConflictDoUpdate({
        target: examSessions.examKey,
        set: {
          questionsJson: session.questionsJson,
          answersJson: session.answersJson,
          currentIndex: session.currentIndex,
          leaveWarnings: session.leaveWarnings,
          startedAt: session.startedAt,
          timeLimitSec: session.timeLimitSec,
          status: session.status,
          examLevel: session.examLevel,
        },
      })
      .run();
  }

  clearActiveSession(examKey: string): void {
    this.db.delete(examSessions).where(eq(examSessions.examKey, examKey)).run();
  }
}

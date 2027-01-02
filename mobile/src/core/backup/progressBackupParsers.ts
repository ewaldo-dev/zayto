import type {
  ExamType,
  LegacySrsStatus,
  SkillPillar,
  SpeakingItemKind,
  SpeakingStatus,
  SrsAttemptType,
  SrsItemType,
  StudyMilestoneStatus,
} from "../../db/schema";
import { isExamLevel } from "../config/examLevelOptions";
import { isPlainObject } from "../preferences/userPreferencesModel";
import type {
  BackupDailyActivityRecord,
  BackupExamResultRecord,
  BackupParadigmFormProgressRecord,
  BackupSentencePracticeRecord,
  BackupSpeakingProgressRecord,
  BackupSrsCardRecord,
  BackupSrsReviewLogRecord,
  BackupStudyMilestoneRecord,
} from "./progressBackupModel";

const VALID_SRS_ITEM_TYPES = new Set<SrsItemType>([
  "word",
  "sentence",
  "conjugation",
  "letter",
  "vowel",
]);
const VALID_ATTEMPT_TYPES = new Set<SrsAttemptType>([
  "scheduled",
  "extra_practice",
  "retry",
  "contextual_practice",
  "skipped_check",
]);
const VALID_SRS_STATUSES = new Set<LegacySrsStatus>(["new", "learning", "review", "mastered"]);
const VALID_SKILL_PILLARS = new Set<SkillPillar>([
  "serto_reading",
  "listening",
  "vocabulary",
  "grammar_roots",
]);
const VALID_EXAM_TYPES = new Set<ExamType>(["chapter", "phase", "script_phase"]);
const VALID_MILESTONE_STATUSES = new Set<StudyMilestoneStatus>(["in_progress", "completed"]);
const VALID_SPEAKING_KINDS = new Set<SpeakingItemKind>(["letter", "vowel", "word", "sentence"]);
const VALID_SPEAKING_STATUSES = new Set<SpeakingStatus>([
  "unspoken",
  "needs_practice",
  "confident",
]);

export function asNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function asFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function asNonNegativeInt(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : fallback;
}

function asNullableInt(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? Math.floor(value) : null;
}

function asBinaryFlag(value: unknown, fallback = 0): number {
  if (value === 1 || value === true) return 1;
  if (value === 0 || value === false) return 0;
  return fallback;
}

export function parseSrsCard(raw: unknown): BackupSrsCardRecord | null {
  if (!isPlainObject(raw)) return null;
  const itemId = asNonEmptyString(raw.itemId);
  if (!itemId) return null;
  const itemType = VALID_SRS_ITEM_TYPES.has(raw.itemType as SrsItemType)
    ? (raw.itemType as SrsItemType)
    : "word";
  const status = VALID_SRS_STATUSES.has(raw.status as LegacySrsStatus)
    ? (raw.status as LegacySrsStatus)
    : "new";
  return {
    itemId,
    itemType,
    status,
    easinessFactor: asFiniteNumber(raw.easinessFactor, 2.5),
    stability: asFiniteNumber(raw.stability, 0),
    difficulty: asFiniteNumber(raw.difficulty, 5),
    intervalDays: asNonNegativeInt(raw.intervalDays, 0),
    repetitions: asNonNegativeInt(raw.repetitions, 0),
    lapses: asNonNegativeInt(raw.lapses, 0),
    correctStreak: asNonNegativeInt(raw.correctStreak, 0),
    totalReviews: asNonNegativeInt(raw.totalReviews, 0),
    totalCorrect: asNonNegativeInt(raw.totalCorrect, 0),
    avgResponseMs: asNonNegativeInt(raw.avgResponseMs, 0),
    lastReviewedAt: asNullableInt(raw.lastReviewedAt),
    nextReviewAt: asNonNegativeInt(raw.nextReviewAt, 0),
    meaningQualified: asBinaryFlag(raw.meaningQualified, 0),
  };
}

export function parseSrsReviewLog(raw: unknown): BackupSrsReviewLogRecord | null {
  if (!isPlainObject(raw)) return null;
  const itemId = asNonEmptyString(raw.itemId);
  if (!itemId || !VALID_SKILL_PILLARS.has(raw.skillPillar as SkillPillar)) return null;
  const reviewedAt = asNullableInt(raw.reviewedAt);
  if (reviewedAt === null) return null;
  return {
    itemId,
    skillPillar: raw.skillPillar as SkillPillar,
    rating: Math.min(4, Math.max(1, asNonNegativeInt(raw.rating, 3))),
    isCorrect: asBinaryFlag(raw.isCorrect, 0),
    responseTimeMs: asNonNegativeInt(raw.responseTimeMs, 0),
    reviewedAt,
    ...(VALID_ATTEMPT_TYPES.has(raw.attemptType as SrsAttemptType)
      ? { attemptType: raw.attemptType as SrsAttemptType }
      : {}),
  };
}

export function parseSentencePractice(raw: unknown): BackupSentencePracticeRecord | null {
  if (!isPlainObject(raw)) return null;
  const sentenceId = asNonEmptyString(raw.sentenceId);
  if (!sentenceId) return null;
  return {
    sentenceId,
    correctStreak: asNonNegativeInt(raw.correctStreak, 0),
    lapses: asNonNegativeInt(raw.lapses, 0),
    lastPracticedAt: asNullableInt(raw.lastPracticedAt),
  };
}

export function parseDailyActivity(raw: unknown): BackupDailyActivityRecord | null {
  if (!isPlainObject(raw)) return null;
  const dateIso = asNonEmptyString(raw.dateIso);
  if (!dateIso || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return null;
  return {
    dateIso,
    studySeconds: asNonNegativeInt(raw.studySeconds, 0),
    reviewsCompleted: asNonNegativeInt(raw.reviewsCompleted, 0),
    lessonsCompleted: asNonNegativeInt(raw.lessonsCompleted, 0),
    xpEarned: asNonNegativeInt(raw.xpEarned, 0),
  };
}

export function parseExamResult(raw: unknown): BackupExamResultRecord | null {
  if (!isPlainObject(raw)) return null;
  const examKey = asNonEmptyString(raw.examKey);
  if (!examKey || !VALID_EXAM_TYPES.has(raw.examType as ExamType)) return null;
  return {
    examKey,
    examType: raw.examType as ExamType,
    passed: asBinaryFlag(raw.passed, 0),
    bestScore: asNonNegativeInt(raw.bestScore, 0),
    attempts: asNonNegativeInt(raw.attempts, 0),
    needsRemediation: asBinaryFlag(raw.needsRemediation, 0),
    remediationWordIdsJson:
      typeof raw.remediationWordIdsJson === "string" ? raw.remediationWordIdsJson : "[]",
    passedAt: asNullableInt(raw.passedAt),
    passedLevel: isExamLevel(raw.passedLevel) ? raw.passedLevel : null,
  };
}

export function parseStudyMilestone(raw: unknown): BackupStudyMilestoneRecord | null {
  if (!isPlainObject(raw)) return null;
  const key = asNonEmptyString(raw.key);
  const completedAt = asNullableInt(raw.completedAt);
  if (!key || completedAt === null) return null;
  const status = VALID_MILESTONE_STATUSES.has(raw.status as StudyMilestoneStatus)
    ? (raw.status as StudyMilestoneStatus)
    : "completed";
  return {
    key,
    status,
    bestScore: asNullableInt(raw.bestScore),
    completedAt,
  };
}

export function parseSpeakingProgress(raw: unknown): BackupSpeakingProgressRecord | null {
  if (!isPlainObject(raw)) return null;
  const itemId = asNonEmptyString(raw.itemId);
  if (!itemId || !VALID_SPEAKING_KINDS.has(raw.itemKind as SpeakingItemKind)) return null;
  const status = VALID_SPEAKING_STATUSES.has(raw.status as SpeakingStatus)
    ? (raw.status as SpeakingStatus)
    : "unspoken";
  return {
    itemId,
    itemKind: raw.itemKind as SpeakingItemKind,
    status,
    attempts: asNonNegativeInt(raw.attempts, 0),
    confidentCount: asNonNegativeInt(raw.confidentCount, 0),
    pinned: asBinaryFlag(raw.pinned, 0),
    deferred: asBinaryFlag(raw.deferred, 0),
    lastPracticedAt: asNullableInt(raw.lastPracticedAt),
  };
}

export function parseParadigmFormProgress(raw: unknown): BackupParadigmFormProgressRecord | null {
  if (!isPlainObject(raw)) return null;
  const paradigmId = asNonEmptyString(raw.paradigmId);
  const person = asNonEmptyString(raw.person);
  if (!paradigmId || !person) return null;
  const lastIsCorrect =
    raw.lastIsCorrect === null || raw.lastIsCorrect === undefined
      ? null
      : asBinaryFlag(raw.lastIsCorrect, 0);
  return {
    paradigmId,
    person,
    attempts: asNonNegativeInt(raw.attempts, 0),
    correctCount: asNonNegativeInt(raw.correctCount, 0),
    lastIsCorrect,
    lastPracticedAt: asNullableInt(raw.lastPracticedAt),
  };
}

export function parseRecordArray<T>(raw: unknown, parser: (item: unknown) => T | null): T[] {
  if (!Array.isArray(raw)) return [];
  const results: T[] = [];
  for (const item of raw) {
    const parsed = parser(item);
    if (parsed !== null) {
      results.push(parsed);
    }
  }
  return results;
}

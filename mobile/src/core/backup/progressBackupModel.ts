import type {
  ExamType,
  SkillPillar,
  SpeakingItemKind,
  SpeakingStatus,
  SrsAttemptType,
  SrsItemType,
  LegacySrsStatus,
  StudyMilestoneStatus,
} from "../../db/schema";
import { type ExamLevel, isExamLevel } from "../config/examLevelOptions";
import { parseOnboardingPreferences } from "../preferences/onboardingPreferencesModel";
import {
  isPlainObject,
  ONBOARDING_PREFS_META_KEY,
  USER_PREFERENCES_META_KEY,
} from "../preferences/userPreferencesModel";

export const PROGRESS_BACKUP_SCHEMA_VERSION = 1;

export const CLOUD_BACKUP_ENABLED_META_KEY = "cloud_backup_enabled";
/** Versioned so existing learners see the corrected backup notice once more. */
export const CLOUD_BACKUP_NOTICE_SEEN_META_KEY = "cloud_backup_notice_seen_v2";
export const CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY = "cloud_backup_last_synced_at";
export const WELCOME_BACK_PENDING_META_KEY = "welcome_back_pending";
export const BACKUP_RECONCILED_META_KEY = "backup_reconciled_v1";
/** Signature of the database state inside the last snapshot written to disk. */
export const BACKUP_SNAPSHOT_SIGNATURE_META_KEY = "backup_snapshot_signature";
/** Unresolved problem with a restored snapshot (`BackupRestoreIssue`). */
export const BACKUP_RESTORE_ISSUE_META_KEY = "backup_restore_issue";
/** `exportedAtMs` of the snapshot that was last restored or imported. */
export const RESTORED_SNAPSHOT_AT_META_KEY = "backup_restored_snapshot_at";
/** Time of the last verified manual file export. */
export const LAST_MANUAL_EXPORT_AT_META_KEY = "backup_last_manual_export_at";
/** File outside the app that is kept up to date (`LinkedProgressFile` JSON). Never backed up. */
export const LINKED_PROGRESS_FILE_META_KEY = "backup_linked_progress_file";
/** How often the full-screen save offer was shown on this device. Never backed up. */
export const SAVE_OFFER_META_KEY = "backup_save_offer_state";
export const SPEAKING_PROGRESS_MIGRATED_META_KEY = "speaking_progress_migrated_v1";
export const SRS_MEANING_QUALIFIED_BACKFILLED_META_KEY = "srs_meaning_qualified_backfilled";

/**
 * Exact `app_meta` keys included in the progress backup snapshot.
 * `cloud_backup_last_synced_at` is intentionally omitted here because it is derived
 * directly from `payload.exportedAtMs` on restore so JSON and DB timestamps stay in sync.
 */
export const SKIPPED_CHECK_META_KEY = "skipped_word_check";

export const BACKUP_META_ALLOWLIST_KEYS = [
  ONBOARDING_PREFS_META_KEY,
  USER_PREFERENCES_META_KEY,
  "reading_preferences",
  "script_speaking_state_v1",
  "feedback_shake_enabled",
  "crash_reporting_enabled",
  "store_review_state",
  SKIPPED_CHECK_META_KEY,
  CLOUD_BACKUP_ENABLED_META_KEY,
  CLOUD_BACKUP_NOTICE_SEEN_META_KEY,
] as const;

const BACKUP_META_ALLOWLIST_PREFIXES = ["reading_bookmark:", "reading_ex_progress:"] as const;

/**
 * - `corrupt`: the restored snapshot was unreadable and moved aside.
 * - `newer_version`: written by a newer app; kept untouched, automatic writes are paused.
 * - `restore_available`: readable after an app update, waiting for the learner's choice.
 */
export type BackupRestoreIssue = "corrupt" | "newer_version" | "restore_available";

export type LinkedFileError = "no_access" | "failed" | "unverified";

/** Learner-chosen file that Zayto keeps updating after each save point. */
export interface LinkedProgressFile {
  uri: string;
  name: string;
  /** Database state inside the last verified write, or `null` when a write is still due. */
  signature: string | null;
  writtenAtMs: number | null;
  error: LinkedFileError | null;
}

export type ProgressBackupInspection =
  | { status: "ok"; payload: ProgressBackupPayload; droppedRows: number }
  | { status: "newer_version" }
  | { status: "invalid" };

export interface BackupSrsCardRecord {
  itemId: string;
  itemType: SrsItemType;
  status: LegacySrsStatus;
  easinessFactor: number;
  stability: number;
  difficulty: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  correctStreak: number;
  totalReviews: number;
  totalCorrect: number;
  avgResponseMs: number;
  lastReviewedAt: number | null;
  nextReviewAt: number;
  meaningQualified: number;
}

export interface BackupSrsReviewLogRecord {
  itemId: string;
  skillPillar: SkillPillar;
  rating: number;
  isCorrect: number;
  responseTimeMs: number;
  reviewedAt: number;
  /** Absent for `scheduled`, the only type that older app versions wrote. */
  attemptType?: SrsAttemptType;
}

export interface BackupSentencePracticeRecord {
  sentenceId: string;
  correctStreak: number;
  lapses: number;
  lastPracticedAt: number | null;
}

export interface BackupParadigmFormProgressRecord {
  paradigmId: string;
  person: string;
  attempts: number;
  correctCount: number;
  lastIsCorrect: number | null;
  lastPracticedAt: number | null;
}

export interface BackupDailyActivityRecord {
  dateIso: string;
  studySeconds: number;
  reviewsCompleted: number;
  lessonsCompleted: number;
  xpEarned: number;
}

export interface BackupExamResultRecord {
  examKey: string;
  examType: ExamType;
  passed: number;
  bestScore: number;
  attempts: number;
  needsRemediation: number;
  remediationWordIdsJson: string;
  passedAt: number | null;
  passedLevel: ExamLevel | null;
}

export interface BackupStudyMilestoneRecord {
  key: string;
  status: StudyMilestoneStatus;
  bestScore: number | null;
  completedAt: number;
}

export interface BackupSpeakingProgressRecord {
  itemId: string;
  itemKind: SpeakingItemKind;
  status: SpeakingStatus;
  attempts: number;
  confidentCount: number;
  pinned: number;
  deferred: number;
  lastPracticedAt: number | null;
}

export interface BackupAppMetaRecord {
  key: string;
  value: string;
}

export interface ProgressBackupPayload {
  schemaVersion: number;
  exportedAtMs: number;
  /** Absent when the cards hold values of the older SM-2 model; restoring converts those. */
  srsModel?: "fsrs5";
  srsCards: BackupSrsCardRecord[];
  srsReviewLogs: BackupSrsReviewLogRecord[];
  /** Absent in files from app versions that kept sentences in `srsCards`. */
  sentencePractice?: BackupSentencePracticeRecord[];
  /** Absent in files from app versions before Traject 4 paradigm practice. */
  paradigmFormProgress?: BackupParadigmFormProgressRecord[];
  dailyActivity: BackupDailyActivityRecord[];
  examResults: BackupExamResultRecord[];
  studyMilestones: BackupStudyMilestoneRecord[];
  speakingProgress: BackupSpeakingProgressRecord[];
  appMeta: BackupAppMetaRecord[];
}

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
const ALLOWLIST_KEY_SET = new Set<string>(BACKUP_META_ALLOWLIST_KEYS);

export function isBackupAllowlistedMetaKey(key: string): boolean {
  if (ALLOWLIST_KEY_SET.has(key)) return true;
  return BACKUP_META_ALLOWLIST_PREFIXES.some((prefix) => key.startsWith(prefix));
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function asFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asNonNegativeInt(value: unknown, fallback: number): number {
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

function parseSrsCard(raw: unknown): BackupSrsCardRecord | null {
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

function parseSrsReviewLog(raw: unknown): BackupSrsReviewLogRecord | null {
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

function parseSentencePractice(raw: unknown): BackupSentencePracticeRecord | null {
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

function parseDailyActivity(raw: unknown): BackupDailyActivityRecord | null {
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

function parseExamResult(raw: unknown): BackupExamResultRecord | null {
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

function parseStudyMilestone(raw: unknown): BackupStudyMilestoneRecord | null {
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

function parseSpeakingProgress(raw: unknown): BackupSpeakingProgressRecord | null {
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

function parseParadigmFormProgress(raw: unknown): BackupParadigmFormProgressRecord | null {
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

function parseAppMeta(raw: unknown): BackupAppMetaRecord | null {
  if (!isPlainObject(raw)) return null;
  const key = asNonEmptyString(raw.key);
  if (!key || typeof raw.value !== "string" || !isBackupAllowlistedMetaKey(key)) return null;
  return { key, value: raw.value };
}

function parseRecordArray<T>(raw: unknown, parser: (item: unknown) => T | null): T[] {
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

/**
 * Serializes a progress backup payload as compact JSON (no indentation) to keep
 * disk writes fast and backup payloads small even as `srs_review_logs` grows.
 */
export function serializeProgressBackup(payload: ProgressBackupPayload): string {
  return JSON.stringify(payload);
}

function countRows(raw: unknown): number {
  return Array.isArray(raw) ? raw.length : 0;
}

/**
 * Parses a raw backup JSON string and tells corrupt files apart from files written by a
 * newer app version. `droppedRows` counts invalid learner rows (not unknown `app_meta` keys).
 */
export function inspectProgressBackup(raw: string): ProgressBackupInspection {
  if (typeof raw !== "string" || raw.trim().length === 0) return { status: "invalid" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: "invalid" };
  }
  if (!isPlainObject(parsed)) return { status: "invalid" };

  const schemaVersion = asNonNegativeInt(parsed.schemaVersion, 0);
  if (schemaVersion < 1) return { status: "invalid" };
  if (schemaVersion > PROGRESS_BACKUP_SCHEMA_VERSION) return { status: "newer_version" };

  const exportedAtMs = asNonNegativeInt(parsed.exportedAtMs, 0);

  const payload: ProgressBackupPayload = {
    schemaVersion,
    exportedAtMs,
    ...(parsed.srsModel === "fsrs5" ? { srsModel: "fsrs5" as const } : {}),
    srsCards: parseRecordArray(parsed.srsCards, parseSrsCard),
    srsReviewLogs: parseRecordArray(parsed.srsReviewLogs, parseSrsReviewLog),
    ...(Array.isArray(parsed.sentencePractice)
      ? { sentencePractice: parseRecordArray(parsed.sentencePractice, parseSentencePractice) }
      : {}),
    ...(Array.isArray(parsed.paradigmFormProgress)
      ? {
          paradigmFormProgress: parseRecordArray(
            parsed.paradigmFormProgress,
            parseParadigmFormProgress
          ),
        }
      : {}),
    dailyActivity: parseRecordArray(parsed.dailyActivity, parseDailyActivity),
    examResults: parseRecordArray(parsed.examResults, parseExamResult),
    studyMilestones: parseRecordArray(parsed.studyMilestones, parseStudyMilestone),
    speakingProgress: parseRecordArray(parsed.speakingProgress, parseSpeakingProgress),
    appMeta: parseRecordArray(parsed.appMeta, parseAppMeta),
  };
  const droppedRows =
    countRows(parsed.srsCards) -
    payload.srsCards.length +
    (countRows(parsed.srsReviewLogs) - payload.srsReviewLogs.length) +
    (countRows(parsed.sentencePractice) - (payload.sentencePractice?.length ?? 0)) +
    (countRows(parsed.paradigmFormProgress) - (payload.paradigmFormProgress?.length ?? 0)) +
    (countRows(parsed.dailyActivity) - payload.dailyActivity.length) +
    (countRows(parsed.examResults) - payload.examResults.length) +
    (countRows(parsed.studyMilestones) - payload.studyMilestones.length) +
    (countRows(parsed.speakingProgress) - payload.speakingProgress.length);
  return { status: "ok", payload, droppedRows };
}

/**
 * Returns true when an SRS card has actual learner history rather than being a
 * bundled `status = 'new'` placeholder row shipped in `surayt.db`.
 */
export function isStudiedSrsCard(
  card: Pick<
    BackupSrsCardRecord,
    "status" | "repetitions" | "totalReviews" | "lapses" | "lastReviewedAt"
  >
): boolean {
  return (
    card.status !== "new" ||
    card.repetitions > 0 ||
    card.totalReviews > 0 ||
    card.lapses > 0 ||
    card.lastReviewedAt !== null
  );
}

/**
 * Returns true when the payload contains actual learning progress (not just onboarding).
 * Used to decide whether `/welcome-back` should be shown after restore.
 */
export function hasRestoredLearningProgress(payload: ProgressBackupPayload): boolean {
  const hasXpOrActivity = payload.dailyActivity.some(
    (day) => day.xpEarned > 0 || day.lessonsCompleted > 0 || day.reviewsCompleted > 0
  );
  return (
    hasXpOrActivity ||
    payload.srsCards.some(isStudiedSrsCard) ||
    payload.examResults.length > 0 ||
    payload.studyMilestones.length > 0 ||
    payload.speakingProgress.length > 0 ||
    (payload.paradigmFormProgress?.length ?? 0) > 0
  );
}

/**
 * Returns true when the payload contains either learning progress or completed onboarding
 * / user preferences worth preserving in a backup snapshot.
 */
export function hasBackupableState(payload: ProgressBackupPayload): boolean {
  if (hasRestoredLearningProgress(payload)) return true;
  const onboardingRow = payload.appMeta.find((entry) => entry.key === ONBOARDING_PREFS_META_KEY);
  if (!onboardingRow) return false;
  const prefs = parseOnboardingPreferences(onboardingRow.value);
  return prefs.completed || Boolean(prefs.legalAcceptedAt);
}

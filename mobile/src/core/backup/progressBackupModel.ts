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
import type { ExamLevel } from "../config/examLevelOptions";
import { parseOnboardingPreferences } from "../preferences/onboardingPreferencesModel";
import {
  isPlainObject,
  ONBOARDING_PREFS_META_KEY,
  USER_PREFERENCES_META_KEY,
} from "../preferences/userPreferencesModel";
import {
  asNonEmptyString,
  asNonNegativeInt,
  parseDailyActivity,
  parseExamResult,
  parseParadigmFormProgress,
  parseRecordArray,
  parseSentencePractice,
  parseSpeakingProgress,
  parseSrsCard,
  parseSrsReviewLog,
  parseStudyMilestone,
} from "./progressBackupParsers";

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
/** Where the learner starts on the learning path (`LearningStartPoint` JSON). */
export const LEARNING_START_META_KEY = "learning_start_point";
/** Whether words or letters came last (`CourseRound`). Never backed up: words then go first. */
export const LAST_COURSE_ROUND_META_KEY = "last_course_round";

export const BACKUP_META_ALLOWLIST_KEYS = [
  ONBOARDING_PREFS_META_KEY,
  USER_PREFERENCES_META_KEY,
  "reading_preferences",
  "script_speaking_state_v1",
  "feedback_shake_enabled",
  "crash_reporting_enabled",
  "store_review_state",
  SKIPPED_CHECK_META_KEY,
  LEARNING_START_META_KEY,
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

const ALLOWLIST_KEY_SET = new Set<string>(BACKUP_META_ALLOWLIST_KEYS);

export function isBackupAllowlistedMetaKey(key: string): boolean {
  if (ALLOWLIST_KEY_SET.has(key)) return true;
  return BACKUP_META_ALLOWLIST_PREFIXES.some((prefix) => key.startsWith(prefix));
}

function parseAppMeta(raw: unknown): BackupAppMetaRecord | null {
  if (!isPlainObject(raw)) return null;
  const key = asNonEmptyString(raw.key);
  if (!key || typeof raw.value !== "string" || !isBackupAllowlistedMetaKey(key)) return null;
  return { key, value: raw.value };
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

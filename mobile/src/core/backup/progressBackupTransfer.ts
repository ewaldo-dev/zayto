import { Directory, File } from "expo-file-system";
import { Platform } from "react-native";
import { runLearningPathTransition } from "../../engine/learningPathTransition";
import { progressBackupRepository } from "../db/repositories";
import { withDocumentPicker } from "./documentPickerLock";
import {
  BackupRestoreIssue,
  hasRestoredLearningProgress,
  inspectProgressBackup,
  ProgressBackupPayload,
  serializeProgressBackup,
} from "./progressBackupModel";
import {
  isSnapshotAwaitingChoice,
  moveWaitingSnapshotAside,
  syncProgressBackupSnapshot,
} from "./progressBackupService";
import {
  pruneSafetyCopies,
  readBackupSnapshotFile,
  readLatestSafetyCopy,
  readSetAsideCopies,
  writeVerifiedSafetyCopy,
} from "./progressBackupStorage";
import { saveTextDocument } from "./zaytoFilesModule";

const EXPORT_MIME_TYPE = "application/json";
/** Far above years of daily review logs, so a file Zayto saved can always be restored. */
export const MAX_IMPORT_FILE_BYTES = 50 * 1024 * 1024;

export type ProgressExportResult = "saved" | "unverified" | "cancelled" | "failed" | "empty";

export interface ProgressSummary {
  exportedAtMs: number;
  totalXp: number;
  lessonsCompleted: number;
  examsPassed: number;
}

export type ProgressImportError =
  "too_large" | "invalid" | "newer_version" | "empty" | "read_failed";

export type ProgressImportCandidate =
  | { status: "cancelled" }
  | { status: "error"; error: ProgressImportError }
  | { status: "ready"; payload: ProgressBackupPayload; summary: ProgressSummary };

export type ProgressImportResult = "restored" | "safety_copy_failed" | "failed";

export function summarizeProgress(payload: ProgressBackupPayload): ProgressSummary {
  return {
    exportedAtMs: payload.exportedAtMs,
    totalXp: payload.dailyActivity.reduce((sum, day) => sum + day.xpEarned, 0),
    lessonsCompleted: payload.dailyActivity.reduce((sum, day) => sum + day.lessonsCompleted, 0),
    examsPassed: payload.examResults.filter((exam) => exam.passed === 1).length,
  };
}

/** Summary of the progress on this device, or `null` when there is nothing to lose. */
export function getCurrentProgressSummary(nowMs: number = Date.now()): ProgressSummary | null {
  const current = progressBackupRepository.exportProgressSnapshot(nowMs);
  return hasRestoredLearningProgress(current) ? summarizeProgress(current) : null;
}

export function buildExportFileName(nowMs: number): string {
  const date = new Date(nowMs);
  const pad = (value: number) => String(value).padStart(2, "0");
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `zayto-voortgang-${day}-${pad(date.getHours())}${pad(date.getMinutes())}.json`;
}

/** Expo rejects with this code when the learner closes the iOS folder picker. */
const PICKER_CANCELLED_CODE = "ERR_FILE_PICKING_CANCELLED";

async function saveToPickedDirectory(
  fileName: string,
  content: string
): Promise<ProgressExportResult> {
  let directory: Directory | null;
  try {
    directory = await withDocumentPicker<Directory | null>(null, () =>
      Directory.pickDirectoryAsync()
    );
  } catch (err) {
    if ((err as { code?: unknown } | null)?.code === PICKER_CANCELLED_CODE) return "cancelled";
    console.warn("Failed to open the folder picker:", err);
    return "failed";
  }
  if (directory === null) return "cancelled";
  let file: File | null = null;
  try {
    file = directory.createFile(fileName, EXPORT_MIME_TYPE);
    file.writeSync(content);
    if (file.textSync() === content) return "saved";
  } catch (err) {
    console.warn("Failed to write progress export:", err);
  }
  try {
    file?.delete();
  } catch {
    // The export is already reported as failed.
  }
  return "failed";
}

/**
 * Saves the learner's progress to a file they choose, straight from the database.
 * Reports `saved` only after the written file was read back and matches.
 */
export async function exportProgressToFile(
  nowMs: number = Date.now()
): Promise<ProgressExportResult> {
  try {
    const payload = progressBackupRepository.exportProgressSnapshot(nowMs);
    if (!hasRestoredLearningProgress(payload)) return "empty";
    const content = serializeProgressBackup(payload);
    const fileName = buildExportFileName(nowMs);
    const result =
      Platform.OS === "android"
        ? await saveTextDocument(fileName, EXPORT_MIME_TYPE, content)
        : await saveToPickedDirectory(fileName, content);
    if (result === "saved") {
      progressBackupRepository.setLastManualExportAtMs(nowMs);
    }
    return result;
  } catch (err) {
    console.warn("Failed to export progress:", err);
    return "failed";
  }
}

/** Validates raw file content strictly: a file with damaged rows is rejected as a whole. */
export function readImportCandidate(raw: string): ProgressImportCandidate {
  const inspection = inspectProgressBackup(raw);
  if (inspection.status === "newer_version") return { status: "error", error: "newer_version" };
  if (inspection.status === "invalid" || inspection.droppedRows > 0) {
    return { status: "error", error: "invalid" };
  }
  if (!hasRestoredLearningProgress(inspection.payload)) {
    return { status: "error", error: "empty" };
  }
  return {
    status: "ready",
    payload: inspection.payload,
    summary: summarizeProgress(inspection.payload),
  };
}

export async function pickProgressImport(): Promise<ProgressImportCandidate> {
  try {
    const picked = await withDocumentPicker(null, () => File.pickFileAsync({ mimeTypes: "*/*" }));
    if (picked === null || picked.canceled) return { status: "cancelled" };
    if (picked.result.size > MAX_IMPORT_FILE_BYTES) {
      return { status: "error", error: "too_large" };
    }
    return readImportCandidate(await picked.result.text());
  } catch (err) {
    console.warn("Failed to read progress import file:", err);
    return { status: "error", error: "read_failed" };
  }
}

function toCandidate(raw: string | null): ProgressImportCandidate {
  return raw === null ? { status: "error", error: "read_failed" } : readImportCandidate(raw);
}

/** Progress that was on this device before the last manual restore. */
export function getSafetyCopyCandidate(): ProgressImportCandidate {
  return toCandidate(readLatestSafetyCopy());
}

/** Newest automatic snapshot that was moved aside and can be restored, or `null`. */
export function getSetAsideCopyCandidate(): ProgressImportCandidate | null {
  for (const raw of readSetAsideCopies()) {
    const candidate = readImportCandidate(raw);
    if (candidate.status === "ready") return candidate;
  }
  return null;
}

/** Automatic snapshot that became readable after an app update. */
export function getWaitingSnapshotCandidate(): ProgressImportCandidate {
  return toCandidate(readBackupSnapshotFile());
}

/**
 * Replaces all progress on this device with `payload`. Existing progress is first saved to a
 * verified safety copy; the database restore itself is a single all-or-nothing transaction.
 */
export function applyProgressImport(
  payload: ProgressBackupPayload,
  nowMs: number = Date.now()
): ProgressImportResult {
  let waitingIssue: BackupRestoreIssue | null = null;
  try {
    if (isSnapshotAwaitingChoice()) waitingIssue = progressBackupRepository.getRestoreIssue();
    const current = progressBackupRepository.exportProgressSnapshot(nowMs);
    let safetyCopyName: string | null = null;
    if (hasRestoredLearningProgress(current)) {
      safetyCopyName = writeVerifiedSafetyCopy(serializeProgressBackup(current), nowMs);
      if (safetyCopyName === null) return "safety_copy_failed";
    }
    progressBackupRepository.restoreProgressSnapshot(payload, "import");
    if (safetyCopyName !== null) pruneSafetyCopies(safetyCopyName);
  } catch (err) {
    console.warn("Failed to import progress:", err);
    return "failed";
  }
  // Before the snapshot below, so that one already holds the start point.
  runLearningPathTransition();
  try {
    if (waitingIssue !== null && !moveWaitingSnapshotAside(nowMs)) {
      // Keep automatic writes paused so the waiting snapshot is not overwritten.
      progressBackupRepository.setRestoreIssue(waitingIssue);
      return "restored";
    }
    syncProgressBackupSnapshot({ checkpointMode: "PASSIVE", force: true, nowMs });
  } catch (err) {
    console.warn("Failed to refresh the automatic snapshot after import:", err);
  }
  return "restored";
}

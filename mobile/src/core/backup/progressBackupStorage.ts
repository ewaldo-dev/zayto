import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

export const PROGRESS_BACKUP_DIR_NAME = "progress_backup";
export const PROGRESS_BACKUP_FILE_NAME = "zayto-progress.json";
const PROGRESS_BACKUP_TMP_FILE_NAME = "zayto-progress.json.tmp";

function getBackupDirectory(): Directory {
  return new Directory(Paths.document, PROGRESS_BACKUP_DIR_NAME);
}

function getBackupFile(): File {
  return new File(getBackupDirectory(), PROGRESS_BACKUP_FILE_NAME);
}

function getBackupTempFile(): File {
  return new File(getBackupDirectory(), PROGRESS_BACKUP_TMP_FILE_NAME);
}

/**
 * Returns whether the local progress backup snapshot exists on disk.
 * Always returns `false` on web.
 */
export function backupSnapshotFileExists(): boolean {
  if (Platform.OS === "web") return false;
  try {
    return getBackupFile().exists;
  } catch {
    return false;
  }
}

/**
 * Reads the raw JSON string from `Documents/progress_backup/zayto-progress.json`
 * (Android: `files/progress_backup/zayto-progress.json`). Returns `null` if absent
 * or unreadable.
 */
export function readBackupSnapshotFile(): string | null {
  if (Platform.OS === "web") return null;
  try {
    const file = getBackupFile();
    if (!file.exists) return null;
    return file.textSync();
  } catch (err) {
    console.warn("Failed to read progress backup snapshot:", err);
    return null;
  }
}

/**
 * Atomically writes compact JSON to `progress_backup/zayto-progress.json` using a
 * temporary sibling file and `moveSync(..., { overwrite: true })` (verified SDK 58 API).
 * Returns `true` on success, `false` on web or I/O error.
 */
export function writeBackupSnapshotFile(content: string): boolean {
  if (Platform.OS === "web") return false;
  try {
    const dir = getBackupDirectory();
    if (!dir.exists) {
      dir.create({ intermediates: true, idempotent: true });
    }
    const tmpFile = getBackupTempFile();
    const targetFile = getBackupFile();
    tmpFile.writeSync(content);
    tmpFile.moveSync(targetFile, { overwrite: true });
    return true;
  } catch (err) {
    console.warn("Failed to write progress backup snapshot:", err);
    try {
      const tmpFile = getBackupTempFile();
      if (tmpFile.exists) {
        tmpFile.delete();
      }
    } catch {
      // Ignore secondary cleanup error.
    }
    return false;
  }
}

/**
 * Deletes both the backup snapshot and any leftover temporary file.
 * Safe no-op on web or when files do not exist.
 */
export function deleteBackupSnapshotFile(): void {
  if (Platform.OS === "web") return;
  for (const file of [getBackupFile(), getBackupTempFile()]) {
    try {
      if (file.exists) {
        file.delete();
      }
    } catch (err) {
      console.warn("Failed to delete progress backup file:", err);
    }
  }
}

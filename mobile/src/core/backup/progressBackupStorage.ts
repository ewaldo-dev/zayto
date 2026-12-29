import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

const PROGRESS_BACKUP_DIR_NAME = "progress_backup";
const PROGRESS_BACKUP_FILE_NAME = "zayto-progress.json";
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
 * Returns whether a local progress backup snapshot (or recoverable `.tmp` sibling)
 * exists on disk. Always returns `false` on web.
 */
export function backupSnapshotFileExists(): boolean {
  if (Platform.OS === "web") return false;
  try {
    return getBackupFile().exists || getBackupTempFile().exists;
  } catch {
    return false;
  }
}

/**
 * Reads the raw JSON string from `Documents/progress_backup/zayto-progress.json`
 * (Android: `files/progress_backup/zayto-progress.json`). Falls back to promoting a
 * leftover `.tmp` file if the OS killed a previous write between delete and move.
 */
export function readBackupSnapshotFile(): string | null {
  if (Platform.OS === "web") return null;
  try {
    const file = getBackupFile();
    if (file.exists) {
      return file.textSync();
    }
    const tmpFile = getBackupTempFile();
    if (!tmpFile.exists) return null;
    const raw = tmpFile.textSync();
    try {
      tmpFile.moveSync(file, { overwrite: true });
    } catch {
      // Keep returning the recovered payload even if promotion fails.
    }
    return raw;
  } catch (err) {
    console.warn("Failed to read progress backup snapshot:", err);
    return null;
  }
}

/**
 * Writes compact JSON to `progress_backup/zayto-progress.json` via a temporary sibling
 * file and `moveSync(..., { overwrite: true })` (SDK 58 API). Cleans up `.tmp` on error.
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
 * Returns `true` when no backup files remain on disk (or on web).
 */
export function deleteBackupSnapshotFile(): boolean {
  if (Platform.OS === "web") return true;
  let allDeleted = true;
  for (const file of [getBackupFile(), getBackupTempFile()]) {
    try {
      if (file.exists) {
        file.delete();
      }
    } catch (err) {
      allDeleted = false;
      console.warn("Failed to delete progress backup file:", err);
    }
  }
  return allDeleted;
}

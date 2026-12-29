import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

const PROGRESS_BACKUP_DIR_NAME = "progress_backup";
const PROGRESS_BACKUP_FILE_NAME = "zayto-progress.json";
const PROGRESS_BACKUP_TMP_FILE_NAME = "zayto-progress.json.tmp";
/** Never uploaded: outside the Android include rules and excluded from iCloud Backup. */
const LOCAL_COPIES_DIR_NAME = "backup_local";
const SAFETY_COPY_PREFIX = "before-restore-";
const UNREADABLE_COPY_PREFIX = "unreadable-";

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

function getLocalCopiesDirectory(): Directory {
  return new Directory(Paths.document, LOCAL_COPIES_DIR_NAME);
}

function ensureLocalCopiesDirectory(): Directory {
  const dir = getLocalCopiesDirectory();
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

function listLocalCopies(prefix: string): File[] {
  const dir = getLocalCopiesDirectory();
  if (!dir.exists) return [];
  return dir
    .list()
    .filter((entry): entry is File => entry instanceof File)
    .filter((file) => file.name.startsWith(prefix))
    .sort((a, b) => b.name.localeCompare(a.name));
}

/**
 * Moves an unreadable snapshot out of the uploaded folder under a unique timestamped
 * name, so neither the next sync nor a second failure can overwrite it.
 */
export function moveUnreadableSnapshotAside(nowMs: number): boolean {
  if (Platform.OS === "web") return false;
  try {
    const source = [getBackupFile(), getBackupTempFile()].find((file) => file.exists);
    if (!source) return false;
    const target = new File(ensureLocalCopiesDirectory(), `${UNREADABLE_COPY_PREFIX}${nowMs}.json`);
    source.moveSync(target);
    return true;
  } catch (err) {
    console.warn("Failed to move unreadable progress backup aside:", err);
    return false;
  }
}

/**
 * Writes a safety copy of the current progress and reads it back.
 * Returns its file name only when the stored bytes match `content`.
 */
export function writeVerifiedSafetyCopy(content: string, nowMs: number): string | null {
  if (Platform.OS === "web") return null;
  const name = `${SAFETY_COPY_PREFIX}${nowMs}.json`;
  try {
    const file = new File(ensureLocalCopiesDirectory(), name);
    file.writeSync(content);
    return file.textSync() === content ? name : null;
  } catch (err) {
    console.warn("Failed to write progress safety copy:", err);
    return null;
  }
}

export function readLatestSafetyCopy(): string | null {
  if (Platform.OS === "web") return null;
  try {
    return listLocalCopies(SAFETY_COPY_PREFIX)[0]?.textSync() ?? null;
  } catch (err) {
    console.warn("Failed to read progress safety copy:", err);
    return null;
  }
}

/** Snapshots moved aside earlier, newest first. Unreadable files are skipped. */
export function readSetAsideCopies(): string[] {
  if (Platform.OS === "web") return [];
  try {
    return listLocalCopies(UNREADABLE_COPY_PREFIX).flatMap((file) => {
      try {
        return [file.textSync()];
      } catch {
        return [];
      }
    });
  } catch (err) {
    console.warn("Failed to list progress copies that were moved aside:", err);
    return [];
  }
}

export function hasSafetyCopy(): boolean {
  if (Platform.OS === "web") return false;
  try {
    return listLocalCopies(SAFETY_COPY_PREFIX).length > 0;
  } catch {
    return false;
  }
}

/** Keeps only `keepName` so at most one safety copy stays on the device. */
export function pruneSafetyCopies(keepName: string): void {
  if (Platform.OS === "web") return;
  try {
    for (const file of listLocalCopies(SAFETY_COPY_PREFIX)) {
      if (file.name !== keepName) file.delete();
    }
  } catch (err) {
    console.warn("Failed to prune old progress safety copies:", err);
  }
}

/** Deletes all safety and unreadable copies when the learner wipes their progress. */
export function deleteLocalBackupCopies(): void {
  if (Platform.OS === "web") return;
  try {
    const dir = getLocalCopiesDirectory();
    if (dir.exists) dir.delete();
  } catch (err) {
    console.warn("Failed to delete local progress copies:", err);
  }
}

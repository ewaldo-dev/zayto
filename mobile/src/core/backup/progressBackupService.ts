import { checkpointDatabaseWal, WalCheckpointMode } from "../../db/client";
import { progressBackupRepository } from "../db/repositories";
import {
  buildComparablePayloadFingerprint,
  hasBackupableState,
  parseAndValidateProgressBackup,
  serializeProgressBackup,
} from "./progressBackupModel";
import {
  backupSnapshotFileExists,
  deleteBackupSnapshotFile,
  readBackupSnapshotFile,
  writeBackupSnapshotFile,
} from "./progressBackupStorage";

export interface ReconcileStartupBackupResult {
  restoredFromBackup: boolean;
  showWelcomeBack: boolean;
  backupEnabled: boolean;
  lastSyncedAtMs: number | null;
}

export interface SyncProgressBackupOptions {
  checkpointMode?: WalCheckpointMode;
  force?: boolean;
  checkFallbackDiff?: boolean;
  nowMs?: number;
}

export interface SetCloudBackupEnabledResult {
  enabled: boolean;
  lastSyncedAtMs: number | null;
}

let isDirty = false;
let lastWrittenFingerprint: string | null = null;

/**
 * Resets in-memory dirty/fingerprint tracking (primarily for unit tests).
 */
export function resetProgressBackupRuntimeState(): void {
  isDirty = false;
  lastWrittenFingerprint = null;
}

/**
 * Marks the local progress snapshot as needing an update on the next sync point.
 */
export function markProgressBackupDirty(): void {
  isDirty = true;
}

function hydrateFingerprintFromDisk(): void {
  if (lastWrittenFingerprint !== null) return;
  const raw = readBackupSnapshotFile();
  if (!raw) return;
  const parsed = parseAndValidateProgressBackup(raw);
  if (!parsed) return;
  lastWrittenFingerprint = buildComparablePayloadFingerprint(parsed);
}

function hasExistingNonEmptyBackupOnDisk(): boolean {
  const raw = readBackupSnapshotFile();
  if (!raw) return false;
  const parsed = parseAndValidateProgressBackup(raw);
  return parsed !== null && hasBackupableState(parsed);
}

/**
 * Runs once on app startup right after `initializeDatabase()`:
 * - On fresh DB import with a valid restored snapshot on disk: restores all progress atomically.
 * - On normal warm launch: hydrates `lastWrittenFingerprint` from any existing snapshot so
 *   read-only sessions stay a true no-op on backgrounding; writes an initial snapshot for
 *   upgrading existing users who already have progress and backup enabled.
 *
 * Pure SQLite + filesystem service (zero store imports per ADR-021).
 */
export function reconcileBackupOnStartup(
  wasFreshDbImport: boolean,
  nowMs: number = Date.now()
): ReconcileStartupBackupResult {
  resetProgressBackupRuntimeState();

  if (wasFreshDbImport && backupSnapshotFileExists()) {
    const raw = readBackupSnapshotFile();
    const parsed = raw ? parseAndValidateProgressBackup(raw) : null;
    if (parsed && hasBackupableState(parsed)) {
      const restored = progressBackupRepository.restoreProgressSnapshot(parsed);
      lastWrittenFingerprint = buildComparablePayloadFingerprint(parsed);
      return {
        restoredFromBackup: true,
        showWelcomeBack: restored.showWelcomeBack,
        backupEnabled: progressBackupRepository.getBackupEnabled(),
        lastSyncedAtMs: restored.lastSyncedAtMs,
      };
    }
  }

  const backupEnabled = progressBackupRepository.getBackupEnabled();
  if (backupEnabled && backupSnapshotFileExists()) {
    hydrateFingerprintFromDisk();
  } else if (backupEnabled && !backupSnapshotFileExists()) {
    const current = progressBackupRepository.exportProgressSnapshot(nowMs);
    if (hasBackupableState(current)) {
      const wrote = writeBackupSnapshotFile(serializeProgressBackup(current));
      if (wrote) {
        progressBackupRepository.setLastSyncedAtMs(current.exportedAtMs);
        lastWrittenFingerprint = buildComparablePayloadFingerprint(current);
      }
    }
  }

  return {
    restoredFromBackup: false,
    showWelcomeBack: progressBackupRepository.isWelcomeBackPending(),
    backupEnabled,
    lastSyncedAtMs: progressBackupRepository.getLastSyncedAtMs(),
  };
}

/**
 * Checkpoints SQLite WAL and atomically updates `zayto-progress.json` when enabled and needed.
 * Enforces the empty-DB safety invariant: never overwrites an existing non-empty backup with
 * empty progress. Returns the new `lastSyncedAtMs` when a write occurred, or `null` otherwise.
 */
export function syncProgressBackupSnapshot(options: SyncProgressBackupOptions = {}): number | null {
  const checkpointMode = options.checkpointMode ?? "PASSIVE";
  checkpointDatabaseWal(checkpointMode);

  if (!progressBackupRepository.getBackupEnabled()) {
    if (backupSnapshotFileExists()) {
      deleteBackupSnapshotFile();
    }
    isDirty = false;
    lastWrittenFingerprint = null;
    return null;
  }

  if (!isDirty && !options.force && !options.checkFallbackDiff) {
    return null;
  }

  // Lazily hydrate fingerprint from disk if needed so read-only sessions stay a true no-op.
  if (lastWrittenFingerprint === null && backupSnapshotFileExists()) {
    hydrateFingerprintFromDisk();
  }

  const exportedAtMs = Math.floor(options.nowMs ?? Date.now());
  const payload = progressBackupRepository.exportProgressSnapshot(exportedAtMs);

  if (!hasBackupableState(payload)) {
    // Safety invariant: never overwrite an existing non-empty snapshot with empty progress.
    if (hasExistingNonEmptyBackupOnDisk()) {
      isDirty = false;
      return null;
    }
    isDirty = false;
    return null;
  }

  const nextFingerprint = buildComparablePayloadFingerprint(payload);
  if (!options.force && nextFingerprint === lastWrittenFingerprint) {
    isDirty = false;
    return null;
  }

  const wrote = writeBackupSnapshotFile(serializeProgressBackup(payload));
  if (!wrote) {
    return null;
  }

  progressBackupRepository.setLastSyncedAtMs(exportedAtMs);
  lastWrittenFingerprint = nextFingerprint;
  isDirty = false;
  return exportedAtMs;
}

/**
 * Persists the user's backup preference and immediately writes or deletes the local snapshot.
 * Disabling also marks the one-time upgrade notice seen so existing users never see it later.
 */
export function setCloudBackupEnabled(
  enabled: boolean,
  nowMs: number = Date.now()
): SetCloudBackupEnabledResult {
  progressBackupRepository.setBackupEnabled(enabled);

  if (!enabled) {
    progressBackupRepository.markBackupNoticeSeen();
    progressBackupRepository.setLastSyncedAtMs(null);
    deleteBackupSnapshotFile();
    isDirty = false;
    lastWrittenFingerprint = null;
    return { enabled: false, lastSyncedAtMs: null };
  }

  isDirty = true;
  const syncedAtMs = syncProgressBackupSnapshot({
    checkpointMode: "PASSIVE",
    force: true,
    nowMs,
  });
  return {
    enabled: true,
    lastSyncedAtMs: syncedAtMs ?? progressBackupRepository.getLastSyncedAtMs(),
  };
}

/**
 * Marks the one-time Dashboard upgrade notice seen and flags the backup snapshot dirty.
 */
export function markBackupNoticeSeenAndDirty(): void {
  progressBackupRepository.markBackupNoticeSeen();
  isDirty = true;
}

/**
 * Resets all learner progress in SQLite and immediately removes the local backup snapshot.
 */
export function resetProgressAndDeleteBackup(): void {
  progressBackupRepository.resetAllUserProgress();
  deleteBackupSnapshotFile();
  resetProgressBackupRuntimeState();
}

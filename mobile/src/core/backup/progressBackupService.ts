import { Platform } from "react-native";
import { checkpointDatabaseWal, WalCheckpointMode } from "../../db/client";
import { progressBackupRepository } from "../db/repositories";
import {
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
  nowMs?: number;
}

export interface SetCloudBackupEnabledResult {
  enabled: boolean;
  lastSyncedAtMs: number | null;
}

let isDirty = false;
let lastSyncedSignature: string | null = null;
let isSyncInFlight = false;
let pendingSyncOptions: SyncProgressBackupOptions | null = null;
let deferredHandle: { cancel?: () => void } | null = null;

/**
 * Resets in-memory dirty/signature/coalescing tracking (for unit tests and dev seeding).
 */
export function resetProgressBackupRuntimeState(): void {
  isDirty = false;
  lastSyncedSignature = null;
  isSyncInFlight = false;
  pendingSyncOptions = null;
  deferredHandle?.cancel?.();
  deferredHandle = null;
}

/**
 * Marks the local progress snapshot as needing an update on the next sync point.
 */
export function markProgressBackupDirty(): void {
  if (Platform.OS === "web") return;
  isDirty = true;
}

function mergeSyncOptions(
  current: SyncProgressBackupOptions | null,
  incoming: SyncProgressBackupOptions
): SyncProgressBackupOptions {
  if (!current) return { ...incoming };
  const checkpointMode: WalCheckpointMode =
    current.checkpointMode === "TRUNCATE" || incoming.checkpointMode === "TRUNCATE"
      ? "TRUNCATE"
      : "PASSIVE";
  return {
    checkpointMode,
    force: Boolean(current.force || incoming.force),
    nowMs: incoming.nowMs ?? current.nowMs,
  };
}

/**
 * Runs once on app startup right after `initializeDatabase()`:
 * - On fresh DB import (or interrupted first startup before `backup_reconciled_v1` was set)
 *   with a valid restored snapshot on disk: restores all progress in one transaction.
 * - On normal warm launch: captures the lightweight SQLite state signature (no disk read
 *   or JSON parse) so read-only sessions stay a true no-op on backgrounding; writes an
 *   initial snapshot for upgrading existing users who already have progress.
 *
 * Pure SQLite + filesystem service (zero store imports per ADR-021).
 */
export function reconcileBackupOnStartup(
  wasFreshDbImport: boolean,
  nowMs: number = Date.now()
): ReconcileStartupBackupResult {
  resetProgressBackupRuntimeState();

  if (Platform.OS === "web") {
    return {
      restoredFromBackup: false,
      showWelcomeBack: false,
      backupEnabled: false,
      lastSyncedAtMs: null,
    };
  }

  const snapshotExists = backupSnapshotFileExists();
  const alreadyReconciled = progressBackupRepository.isBackupReconciled();
  const shouldAttemptRestore =
    snapshotExists &&
    (wasFreshDbImport ||
      (!alreadyReconciled &&
        !hasBackupableState(progressBackupRepository.exportProgressSnapshot(nowMs))));

  if (shouldAttemptRestore) {
    const raw = readBackupSnapshotFile();
    const parsed = raw ? parseAndValidateProgressBackup(raw) : null;
    if (parsed && hasBackupableState(parsed)) {
      const restored = progressBackupRepository.restoreProgressSnapshot(parsed);
      lastSyncedSignature = progressBackupRepository.getProgressStateSignature();
      return {
        restoredFromBackup: true,
        showWelcomeBack: restored.showWelcomeBack,
        backupEnabled: progressBackupRepository.getBackupEnabled(),
        lastSyncedAtMs: restored.lastSyncedAtMs,
      };
    }
  }

  const backupEnabled = progressBackupRepository.getBackupEnabled();
  let lastSyncedAtMs = progressBackupRepository.getLastSyncedAtMs();
  if (!backupEnabled && snapshotExists) {
    deleteBackupSnapshotFile();
  } else if (backupEnabled && snapshotExists) {
    lastSyncedSignature = progressBackupRepository.getProgressStateSignature();
  } else if (backupEnabled && !snapshotExists) {
    const current = progressBackupRepository.exportProgressSnapshot(nowMs);
    if (hasBackupableState(current)) {
      const wrote = writeBackupSnapshotFile(serializeProgressBackup(current));
      if (wrote) {
        progressBackupRepository.setLastSyncedAtMs(current.exportedAtMs);
        lastSyncedAtMs = current.exportedAtMs;
        lastSyncedSignature = progressBackupRepository.getProgressStateSignature();
      }
    }
  }

  if (!alreadyReconciled) {
    progressBackupRepository.setBackupReconciled(true);
  }

  return {
    restoredFromBackup: false,
    showWelcomeBack: progressBackupRepository.isWelcomeBackPending(),
    backupEnabled,
    lastSyncedAtMs,
  };
}

function executeSyncPass(options: SyncProgressBackupOptions): number | null {
  const checkpointMode = options.checkpointMode ?? "PASSIVE";
  checkpointDatabaseWal(checkpointMode);

  if (!progressBackupRepository.getBackupEnabled()) {
    if (backupSnapshotFileExists()) {
      deleteBackupSnapshotFile();
    }
    isDirty = false;
    lastSyncedSignature = null;
    return null;
  }

  const currentSignature = progressBackupRepository.getProgressStateSignature();
  const snapshotExists = backupSnapshotFileExists();
  if (!options.force && !isDirty && snapshotExists && currentSignature === lastSyncedSignature) {
    return null;
  }

  if (!options.force && snapshotExists && currentSignature === lastSyncedSignature) {
    isDirty = false;
    return null;
  }

  const exportedAtMs = Math.floor(options.nowMs ?? Date.now());
  const payload = progressBackupRepository.exportProgressSnapshot(exportedAtMs);

  if (!hasBackupableState(payload)) {
    // Safety invariant: never overwrite an existing non-empty snapshot with empty progress.
    isDirty = false;
    return null;
  }

  const wrote = writeBackupSnapshotFile(serializeProgressBackup(payload));
  if (!wrote) {
    return null;
  }

  progressBackupRepository.setLastSyncedAtMs(exportedAtMs);
  lastSyncedSignature = currentSignature;
  isDirty = false;
  return exportedAtMs;
}

/**
 * Checkpoints SQLite WAL and updates `zayto-progress.json` when enabled and needed.
 * Uses an in-flight coalescing guard so deferred PASSIVE syncs and background TRUNCATE
 * syncs never race on `.tmp`. Returns the new `lastSyncedAtMs` on write, or `null`.
 */
export function syncProgressBackupSnapshot(options: SyncProgressBackupOptions = {}): number | null {
  if (Platform.OS === "web") return null;

  if (deferredHandle) {
    deferredHandle.cancel?.();
    deferredHandle = null;
  }

  if (isSyncInFlight) {
    pendingSyncOptions = mergeSyncOptions(pendingSyncOptions, options);
    return null;
  }

  isSyncInFlight = true;
  let lastResult: number | null = null;
  try {
    lastResult = executeSyncPass(options);
    while (pendingSyncOptions !== null) {
      const nextOptions = pendingSyncOptions;
      pendingSyncOptions = null;
      const trailingResult = executeSyncPass(nextOptions);
      if (trailingResult !== null) {
        lastResult = trailingResult;
      }
    }
  } finally {
    isSyncInFlight = false;
  }
  return lastResult;
}

/**
 * Schedules a non-blocking PASSIVE backup sync on the next idle/macrotask tick.
 * Call `markProgressBackupDirty()` synchronously before invoking this helper so a
 * fast `AppState -> "background"` transition still catches and coalesces the update.
 */
export function scheduleDeferredProgressBackupSync(
  onSynced?: (syncedAtMs: number) => void,
  options: SyncProgressBackupOptions = { checkpointMode: "PASSIVE" }
): void {
  if (Platform.OS === "web") return;
  deferredHandle?.cancel?.();

  const runSync = () => {
    deferredHandle = null;
    try {
      const syncedAtMs = syncProgressBackupSnapshot(options);
      if (syncedAtMs !== null) {
        onSynced?.(syncedAtMs);
      }
    } catch {
      // Non-blocking: local SQLite write already succeeded.
    }
  };

  const g = globalThis as {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  if (typeof g.requestIdleCallback === "function") {
    const id = g.requestIdleCallback(runSync, { timeout: 1000 });
    deferredHandle = {
      cancel: () => g.cancelIdleCallback?.(id),
    };
    return;
  }

  const timer = setTimeout(runSync, 0);
  deferredHandle = {
    cancel: () => clearTimeout(timer),
  };
}

/**
 * Persists the user's backup preference and immediately writes or deletes the local snapshot.
 * Disabling also marks the one-time upgrade notice seen so existing users never see it later.
 */
export function setCloudBackupEnabled(
  enabled: boolean,
  nowMs: number = Date.now()
): SetCloudBackupEnabledResult {
  if (Platform.OS === "web") {
    return { enabled: false, lastSyncedAtMs: null };
  }

  progressBackupRepository.setBackupEnabled(enabled);

  if (!enabled) {
    progressBackupRepository.markBackupNoticeSeen();
    progressBackupRepository.setLastSyncedAtMs(null);
    deleteBackupSnapshotFile();
    isDirty = false;
    lastSyncedSignature = null;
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
  if (Platform.OS === "web") return;
  progressBackupRepository.markBackupNoticeSeen();
  isDirty = true;
}

/**
 * Removes the local backup snapshot first, then resets all learner progress in SQLite
 * while keeping `backup_reconciled_v1 = '1'` so an undeleted file can never resurrect
 * old progress on the next launch.
 */
export function resetProgressAndDeleteBackup(): void {
  if (Platform.OS !== "web") {
    deleteBackupSnapshotFile();
  }
  progressBackupRepository.resetAllUserProgress();
  resetProgressBackupRuntimeState();
}

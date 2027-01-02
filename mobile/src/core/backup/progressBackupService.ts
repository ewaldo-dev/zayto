import { Platform } from "react-native";
import { checkpointDatabaseWal, WalCheckpointMode } from "../../db/client";
import { runLearningPathTransition } from "../../engine/learningPathTransition";
import { progressBackupRepository } from "../db/repositories";
import {
  hasBackupableState,
  hasRestoredLearningProgress,
  inspectProgressBackup,
  ProgressBackupInspection,
  ProgressBackupPayload,
  serializeProgressBackup,
} from "./progressBackupModel";
import {
  backupSnapshotFileExists,
  deleteBackupSnapshotFile,
  deleteLocalBackupCopies,
  moveUnreadableSnapshotAside,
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

/** What one sync pass computed. The other fields are null when nothing had to be exported. */
export interface ProgressSyncPass {
  signature: string;
  payload: ProgressBackupPayload | null;
  json: string | null;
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
let afterSyncListener: ((pass: ProgressSyncPass | null) => void) | null = null;
let lastPass: ProgressSyncPass | null = null;
let writeStatusListener: ((failed: boolean) => void) | null = null;

/**
 * Registers the listener that surfaces failed or recovered snapshot writes in the UI.
 */
export function setBackupWriteStatusListener(listener: ((failed: boolean) => void) | null): void {
  writeStatusListener = listener;
}

/**
 * Registers follow-up work for every save point, whether or not the snapshot changed. The
 * listener gets what this pass already computed; it is only current during that same call.
 */
export function setAfterSyncListener(
  listener: ((pass: ProgressSyncPass | null) => void) | null
): void {
  afterSyncListener = listener;
}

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

/**
 * Automatic writes pause while an unread snapshot from another app version waits on disk,
 * so new progress never replaces it before the learner has chosen what to keep.
 */
export function isSnapshotAwaitingChoice(): boolean {
  const issue = progressBackupRepository.getRestoreIssue();
  return issue === "newer_version" || issue === "restore_available";
}

/** Moves a waiting snapshot aside; returns `false` while it is still in the way of new writes. */
export function moveWaitingSnapshotAside(nowMs: number): boolean {
  return moveUnreadableSnapshotAside(nowMs) || !backupSnapshotFileExists();
}

/**
 * Writes `payload` to disk and records which database state the file now contains.
 */
function writeSnapshot(
  payload: ProgressBackupPayload,
  signature: string,
  json: string = serializeProgressBackup(payload)
): boolean {
  const wrote = writeBackupSnapshotFile(json);
  writeStatusListener?.(!wrote);
  if (!wrote) return false;
  progressBackupRepository.setLastSyncedAtMs(payload.exportedAtMs);
  progressBackupRepository.setSnapshotSignature(signature);
  lastSyncedSignature = signature;
  return true;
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
 * Restores the snapshot on disk, or records why that is not possible.
 */
function tryRestoreSnapshotOnStartup(
  inspection: ProgressBackupInspection,
  nowMs: number
): ReconcileStartupBackupResult | null {
  if (inspection.status === "newer_version") {
    progressBackupRepository.setRestoreIssue("newer_version");
    return null;
  }
  if (inspection.status === "invalid") {
    moveUnreadableSnapshotAside(nowMs);
    progressBackupRepository.setRestoreIssue("corrupt");
    return null;
  }
  if (!hasBackupableState(inspection.payload)) return null;

  const restored = progressBackupRepository.restoreProgressSnapshot(inspection.payload);
  lastSyncedSignature = progressBackupRepository.getProgressStateSignature();
  progressBackupRepository.setSnapshotSignature(lastSyncedSignature);
  return {
    restoredFromBackup: true,
    showWelcomeBack: restored.showWelcomeBack,
    backupEnabled: progressBackupRepository.getBackupEnabled(),
    lastSyncedAtMs: restored.lastSyncedAtMs,
  };
}

/**
 * Runs once on app startup right after `initializeDatabase()`:
 * - On fresh DB import (or interrupted first startup before `backup_reconciled_v1` was set)
 *   with a valid restored snapshot on disk: restores all progress in one transaction.
 * - When a snapshot from a newer app version became readable after an update: restores it if
 *   this device has no progress yet, otherwise leaves the choice to the learner.
 * - On normal warm launch: compares the database with the signature of the last written
 *   snapshot and rewrites the file when the app was killed before it could be updated.
 *
 * Pure SQLite + filesystem service (zero store imports).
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
  if (!snapshotExists && isSnapshotAwaitingChoice()) {
    progressBackupRepository.setRestoreIssue(null);
  }
  const wasWaitingForUpdate = progressBackupRepository.getRestoreIssue() === "newer_version";

  if (snapshotExists) {
    const isInterruptedFirstStart =
      !alreadyReconciled &&
      !hasBackupableState(progressBackupRepository.exportProgressSnapshot(nowMs));
    const inspection =
      wasFreshDbImport || isInterruptedFirstStart || wasWaitingForUpdate
        ? inspectProgressBackup(readBackupSnapshotFile() ?? "")
        : null;
    const canRestoreAfterUpdate = wasWaitingForUpdate && inspection?.status === "ok";
    const hasLocalProgress =
      canRestoreAfterUpdate &&
      hasRestoredLearningProgress(progressBackupRepository.exportProgressSnapshot(nowMs));

    if (hasLocalProgress) {
      progressBackupRepository.setRestoreIssue("restore_available");
    } else if (
      inspection &&
      (wasFreshDbImport || isInterruptedFirstStart || canRestoreAfterUpdate)
    ) {
      const restored = tryRestoreSnapshotOnStartup(inspection, nowMs);
      if (restored) return restored;
    }
  }

  const backupEnabled = progressBackupRepository.getBackupEnabled();
  if (!backupEnabled) {
    if (snapshotExists) deleteBackupSnapshotFile();
  } else if (!isSnapshotAwaitingChoice()) {
    const signature = progressBackupRepository.getProgressStateSignature();
    lastSyncedSignature = signature;
    if (
      !backupSnapshotFileExists() ||
      progressBackupRepository.getSnapshotSignature() !== signature
    ) {
      const current = progressBackupRepository.exportProgressSnapshot(nowMs);
      if (hasRestoredLearningProgress(current) && !writeSnapshot(current, signature)) {
        lastSyncedSignature = null;
        isDirty = true;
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
    lastSyncedAtMs: progressBackupRepository.getLastSyncedAtMs(),
  };
}

function executeSyncPass(options: SyncProgressBackupOptions): number | null {
  lastPass = null;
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
  if (isSnapshotAwaitingChoice()) return null;

  const currentSignature = progressBackupRepository.getProgressStateSignature();
  lastPass = { signature: currentSignature, payload: null, json: null };
  const snapshotExists = backupSnapshotFileExists();
  if (!options.force && snapshotExists && currentSignature === lastSyncedSignature) {
    isDirty = false;
    return null;
  }

  const exportedAtMs = Math.floor(options.nowMs ?? Date.now());
  const payload = progressBackupRepository.exportProgressSnapshot(exportedAtMs);
  lastPass = { signature: currentSignature, payload, json: null };

  if (!hasRestoredLearningProgress(payload)) {
    // Safety invariant: a fresh install without learning progress never writes a snapshot,
    // so it cannot replace an earlier snapshot on disk or in the learner's own cloud.
    isDirty = false;
    return null;
  }

  const json = serializeProgressBackup(payload);
  lastPass = { signature: currentSignature, payload, json };
  if (!writeSnapshot(payload, currentSignature, json)) {
    isDirty = true;
    return null;
  }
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
    const pass = lastPass;
    lastPass = null;
    afterSyncListener?.(pass);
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
 * A snapshot the learner has not reviewed yet is kept locally instead of being deleted.
 */
export function setCloudBackupEnabled(
  enabled: boolean,
  nowMs: number = Date.now()
): SetCloudBackupEnabledResult {
  if (Platform.OS === "web") {
    return { enabled: false, lastSyncedAtMs: null };
  }

  if (!enabled && isSnapshotAwaitingChoice() && !moveWaitingSnapshotAside(nowMs)) {
    throw new Error("Waiting progress snapshot could not be moved aside.");
  }
  progressBackupRepository.setBackupEnabled(enabled);

  if (!enabled) {
    progressBackupRepository.markBackupNoticeSeen();
    progressBackupRepository.setLastSyncedAtMs(null);
    progressBackupRepository.setSnapshotSignature(null);
    progressBackupRepository.setRestoreIssue(null);
    writeStatusListener?.(false);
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
 * Keeps the current progress after a restore problem and resumes automatic snapshots.
 * Returns the time of the new snapshot, or `null` when nothing was written. Throws, with
 * writes still paused, when the waiting snapshot could not be moved to safety.
 */
export function dismissRestoreIssue(nowMs: number = Date.now()): number | null {
  if (isSnapshotAwaitingChoice() && !moveWaitingSnapshotAside(nowMs)) {
    throw new Error("Waiting progress snapshot could not be moved aside.");
  }
  progressBackupRepository.setRestoreIssue(null);
  return syncProgressBackupSnapshot({ checkpointMode: "PASSIVE", force: true, nowMs });
}

/**
 * Removes the local backup snapshot first, then resets all learner progress in SQLite
 * while keeping `backup_reconciled_v1 = '1'` so an undeleted file can never resurrect
 * old progress on the next launch.
 */
export function resetProgressAndDeleteBackup(): void {
  if (Platform.OS !== "web") {
    deleteBackupSnapshotFile();
    deleteLocalBackupCopies();
  }
  progressBackupRepository.resetAllUserProgress();
  runLearningPathTransition();
  resetProgressBackupRuntimeState();
}

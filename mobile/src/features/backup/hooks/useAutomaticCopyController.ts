import { useState } from "react";
import {
  dismissRestoreIssue,
  setCloudBackupEnabled,
  syncProgressBackupSnapshot,
} from "../../../core/backup/progressBackupService";
import { hasSafetyCopy } from "../../../core/backup/progressBackupStorage";
import { getSetAsideCopyCandidate } from "../../../core/backup/progressBackupTransfer";
import { progressBackupRepository } from "../../../core/db/repositories";
import { useAppStore } from "../../../store/useAppStore";

/** On/off switch of the automatic device copy, without reading any older copies from disk. */
export function useAutomaticCopyToggle() {
  const enabled = useAppStore((s) => s.cloudBackupEnabled);
  const [settingFailed, setSettingFailed] = useState(false);

  /** Returns whether the choice was saved. */
  const toggleEnabled = (nextValue: boolean): boolean => {
    setSettingFailed(false);
    try {
      const result = setCloudBackupEnabled(nextValue);
      const store = useAppStore.getState();
      store.setCloudBackupEnabled(result.enabled);
      store.setCloudBackupLastSyncedAtMs(result.lastSyncedAtMs);
      return true;
    } catch (err) {
      console.warn("Failed to persist automatic copy preference:", err);
      setSettingFailed(true);
      return false;
    }
  };

  return { enabled, settingFailed, setSettingFailed, toggleEnabled };
}

/**
 * State and actions for the automatic device copy: on/off, retry after a failed write, and
 * resolving a snapshot that could not be restored at startup.
 */
export function useAutomaticCopyController() {
  const { enabled, settingFailed, setSettingFailed, ...copyToggle } = useAutomaticCopyToggle();
  const lastWrittenAtMs = useAppStore((s) => s.cloudBackupLastSyncedAtMs);
  const writeFailed = useAppStore((s) => s.cloudBackupWriteFailed);
  const [restoreIssue, setRestoreIssue] = useState(() =>
    progressBackupRepository.getRestoreIssue()
  );
  const [safetyCopyAvailable] = useState(() => hasSafetyCopy());
  const [setAsideCopyAvailable, setSetAsideCopyAvailable] = useState(
    () => getSetAsideCopyCandidate() !== null
  );

  const publishWrite = (writtenAtMs: number | null) => {
    if (writtenAtMs !== null) {
      useAppStore.getState().setCloudBackupLastSyncedAtMs(writtenAtMs);
    }
  };

  const toggleEnabled = (nextValue: boolean) => {
    if (!copyToggle.toggleEnabled(nextValue)) return;
    setRestoreIssue(progressBackupRepository.getRestoreIssue());
    setSetAsideCopyAvailable(getSetAsideCopyCandidate() !== null);
  };

  const retryWrite = () => {
    publishWrite(syncProgressBackupSnapshot({ checkpointMode: "PASSIVE", force: true }));
  };

  const keepCurrentProgress = () => {
    setSettingFailed(false);
    try {
      publishWrite(dismissRestoreIssue());
      setRestoreIssue(null);
      setSetAsideCopyAvailable(getSetAsideCopyCandidate() !== null);
    } catch (err) {
      console.warn("Failed to resolve the waiting progress copy:", err);
      setSettingFailed(true);
    }
  };

  return {
    enabled,
    lastWrittenAtMs,
    writeFailed: enabled && writeFailed,
    settingFailed,
    restoreIssue,
    safetyCopyAvailable,
    setAsideCopyAvailable,
    toggleEnabled,
    retryWrite,
    keepCurrentProgress,
  };
}

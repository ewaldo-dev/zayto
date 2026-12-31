import { useState } from "react";
import { useRouter } from "expo-router";
import type { ProgressBackupPayload } from "../../../core/backup/progressBackupModel";
import {
  applyProgressImport,
  exportProgressToFile,
  getCurrentProgressSummary,
  getSafetyCopyCandidate,
  getSetAsideCopyCandidate,
  getWaitingSnapshotCandidate,
  pickProgressImport,
  ProgressImportCandidate,
  ProgressSummary,
} from "../../../core/backup/progressBackupTransfer";
import { triggerNotificationHaptic } from "../../../core/utils/hapticsUtils";
import { useAppStore } from "../../../store/useAppStore";
import { hydrateStoreFromReplacedProgress } from "../engine/hydrateStoreFlags";
import {
  EXPORT_MESSAGES_NL,
  IMPORT_ERROR_MESSAGES_NL,
  RESTORE_ERROR_MESSAGES_NL,
} from "../model/backupCopy";
import type { ExclusiveTask, TransferMessage } from "./useExclusiveTask";

export interface RestorePreview {
  payload: ProgressBackupPayload;
  incoming: ProgressSummary;
  current: ProgressSummary | null;
}

/**
 * Coordinates saving progress to a file and restoring it after an explicit preview.
 * Shared by the backup screen and the onboarding restore step.
 */
export function useProgressTransferController(task: ExclusiveTask) {
  const router = useRouter();
  const [preview, setPreview] = useState<RestorePreview | null>(null);

  const setMessage = (message: TransferMessage | null) => task.showMessage("import", message);

  const openLocalCopy = (read: () => ProgressImportCandidate | null) => {
    if (task.isRunning()) return;
    setMessage(null);
    const candidate = read();
    if (candidate) showCandidate(candidate);
  };

  const showCandidate = (candidate: ProgressImportCandidate) => {
    if (candidate.status === "cancelled") return;
    if (candidate.status === "error") {
      setMessage({ tone: "error", text: IMPORT_ERROR_MESSAGES_NL[candidate.error] });
      return;
    }
    setPreview({
      payload: candidate.payload,
      incoming: candidate.summary,
      current: getCurrentProgressSummary(),
    });
  };

  const exportProgress = () =>
    task.run("export", async () => {
      const nowMs = Date.now();
      const result = await exportProgressToFile(nowMs);
      if (result === "cancelled") return;
      if (result === "saved") {
        useAppStore.getState().setLastManualExportAtMs(nowMs);
        triggerNotificationHaptic("success");
      }
      setMessage({
        tone: result === "saved" ? "success" : result === "failed" ? "error" : "info",
        text: EXPORT_MESSAGES_NL[result],
      });
    });

  const pickImport = () =>
    task.run("import", async () => {
      showCandidate(await pickProgressImport());
    });

  const confirmRestore = () => {
    if (!preview || task.isRunning()) return;
    const result = applyProgressImport(preview.payload);
    setPreview(null);
    if (result !== "restored") {
      setMessage({ tone: "error", text: RESTORE_ERROR_MESSAGES_NL[result] });
      return;
    }
    hydrateStoreFromReplacedProgress();
    // Drop screens that still show the replaced progress.
    if (router.canDismiss()) router.dismissAll();
    router.replace("/welcome-back");
  };

  return {
    busy: task.running,
    message: task.message && task.message.task !== "link" ? task.message : null,
    preview,
    exportProgress,
    pickImport,
    openSafetyCopy: () => openLocalCopy(getSafetyCopyCandidate),
    openSetAsideCopy: () => openLocalCopy(getSetAsideCopyCandidate),
    openWaitingSnapshot: () => openLocalCopy(getWaitingSnapshotCandidate),
    confirmRestore,
    cancelRestore: () => setPreview(null),
    clearMessage: () => setMessage(null),
  };
}

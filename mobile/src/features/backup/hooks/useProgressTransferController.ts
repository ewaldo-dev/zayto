import { useRef, useState } from "react";
import { useRouter } from "expo-router";
import type { ProgressBackupPayload } from "../../../core/backup/progressBackupModel";
import {
  applyProgressImport,
  exportProgressToFile,
  getCurrentProgressSummary,
  getSafetyCopyCandidate,
  getWaitingSnapshotCandidate,
  pickProgressImport,
  ProgressImportCandidate,
  ProgressSummary,
} from "../../../core/backup/progressBackupTransfer";
import { hydrateUserPreferencesFromDb } from "../../../core/preferences/userPreferencesActions";
import { triggerNotificationHaptic } from "../../../core/utils/hapticsUtils";
import { syncUserStatsFromDb } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { hydrateStoreFlagsFromDb } from "../engine/hydrateStoreFlags";
import {
  EXPORT_MESSAGES_NL,
  IMPORT_ERROR_MESSAGES_NL,
  RESTORE_ERROR_MESSAGES_NL,
} from "../model/backupCopy";

export interface TransferMessage {
  tone: "success" | "error" | "info";
  text: string;
}

export interface RestorePreview {
  payload: ProgressBackupPayload;
  incoming: ProgressSummary;
  current: ProgressSummary | null;
}

/**
 * Coordinates saving progress to a file and restoring it after an explicit preview.
 * Shared by the backup screen and the onboarding restore entry.
 */
export function useProgressTransferController() {
  const router = useRouter();
  const [busy, setBusy] = useState<"export" | "import" | null>(null);
  const [message, setMessage] = useState<TransferMessage | null>(null);
  const [preview, setPreview] = useState<RestorePreview | null>(null);
  const inFlightRef = useRef(false);

  const runExclusive = async (kind: "export" | "import", task: () => Promise<void>) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(kind);
    setMessage(null);
    try {
      await task();
    } finally {
      inFlightRef.current = false;
      setBusy(null);
    }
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
    runExclusive("export", async () => {
      const nowMs = Date.now();
      const result = await exportProgressToFile(nowMs);
      if (result === "cancelled") return;
      if (result === "saved") {
        useAppStore.getState().setLastManualExportAtMs(nowMs);
        triggerNotificationHaptic("success");
      }
      setMessage({
        tone: result === "saved" ? "success" : result === "empty" ? "info" : "error",
        text: EXPORT_MESSAGES_NL[result],
      });
    });

  const pickImport = () =>
    runExclusive("import", async () => {
      showCandidate(await pickProgressImport());
    });

  const confirmRestore = () => {
    if (!preview || inFlightRef.current) return;
    const result = applyProgressImport(preview.payload);
    setPreview(null);
    if (result !== "restored") {
      setMessage({ tone: "error", text: RESTORE_ERROR_MESSAGES_NL[result] });
      return;
    }
    hydrateUserPreferencesFromDb();
    syncUserStatsFromDb();
    hydrateStoreFlagsFromDb();
    // Drop screens that still show the replaced progress.
    if (router.canDismiss()) router.dismissAll();
    router.replace("/welcome-back");
  };

  return {
    busy,
    message,
    preview,
    exportProgress,
    pickImport,
    openSafetyCopy: () => showCandidate(getSafetyCopyCandidate()),
    openWaitingSnapshot: () => showCandidate(getWaitingSnapshotCandidate()),
    confirmRestore,
    cancelRestore: () => setPreview(null),
  };
}

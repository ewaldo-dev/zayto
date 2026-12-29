import { useRef, useState } from "react";
import {
  isLinkedProgressFileSupported,
  linkProgressFile,
  syncLinkedProgressFile,
  unlinkProgressFile,
} from "../../../core/backup/linkedProgressFile";
import { triggerNotificationHaptic } from "../../../core/utils/hapticsUtils";
import { useAppStore } from "../../../store/useAppStore";
import { LINK_FILE_MESSAGES_NL } from "../model/backupCopy";

/** State and actions for the learner-chosen file that Zayto keeps up to date. */
export function useLinkedFileController() {
  const link = useAppStore((s) => s.linkedProgressFile);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const runExclusive = async (task: () => Promise<void>) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    setMessage(null);
    try {
      await task();
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const chooseFile = () =>
    runExclusive(async () => {
      const result = await linkProgressFile();
      if (result === "linked") {
        triggerNotificationHaptic("success");
      } else if (result !== "cancelled") {
        setMessage(LINK_FILE_MESSAGES_NL[result]);
      }
    });

  return {
    supported: isLinkedProgressFileSupported(),
    link,
    busy,
    message,
    chooseFile,
    toggle: (nextValue: boolean) => (nextValue ? chooseFile() : runExclusive(unlinkProgressFile)),
    retry: () => runExclusive(syncLinkedProgressFile),
  };
}

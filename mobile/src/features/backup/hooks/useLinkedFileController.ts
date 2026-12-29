import {
  isLinkedProgressFileSupported,
  linkProgressFile,
  syncLinkedProgressFile,
  unlinkProgressFile,
} from "../../../core/backup/linkedProgressFile";
import { triggerNotificationHaptic } from "../../../core/utils/hapticsUtils";
import { useAppStore } from "../../../store/useAppStore";
import { LINK_FILE_MESSAGES_NL } from "../model/backupCopy";
import type { ExclusiveTask } from "./useExclusiveTask";

/** State and actions for the learner-chosen file that Zayto keeps up to date. */
export function useLinkedFileController(task: ExclusiveTask) {
  const link = useAppStore((s) => s.linkedProgressFile);
  const runExclusive = (action: () => Promise<void>) => task.run("link", action);

  const chooseFile = () =>
    runExclusive(async () => {
      const result = await linkProgressFile();
      if (result === "linked") {
        triggerNotificationHaptic("success");
      } else if (result !== "cancelled") {
        task.showMessage("link", { tone: "error", text: LINK_FILE_MESSAGES_NL[result] });
      }
    });

  return {
    supported: isLinkedProgressFileSupported(),
    link,
    busy: task.running !== null,
    message: task.message?.task === "link" ? task.message : null,
    chooseFile,
    toggle: (nextValue: boolean) => (nextValue ? chooseFile() : runExclusive(unlinkProgressFile)),
    retry: () => runExclusive(() => syncLinkedProgressFile()),
  };
}

import { useCallback, useEffect, useRef } from "react";
import { BackHandler } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { isLinkedProgressFileSupported } from "../../../core/backup/linkedProgressFile";
import { navigateBackOrReplace } from "../../../engine/backNavigation";
import { useAppStore } from "../../../store/useAppStore";
import { describeLinkedFile, EXPORT_MESSAGES_NL, LINKED_FILE_ERRORS_NL } from "../model/backupCopy";
import { useLinkedFileController } from "./useLinkedFileController";
import { useExclusiveTask } from "./useExclusiveTask";
import { useProgressTransferController } from "./useProgressTransferController";

export interface SaveOfferOutcome {
  verified: boolean;
  title: string;
  detail: string;
}

/**
 * Save action, outcome, and exit of the save offer. Leaving always continues to where the
 * learner was heading: the next script lesson when one was requested, otherwise back.
 */
export function useSaveOfferController() {
  const router = useRouter();
  const { nextScriptLessonId } = useLocalSearchParams<{ nextScriptLessonId?: string }>();
  const canLinkFile = isLinkedProgressFileSupported();
  const task = useExclusiveTask();
  const linked = useLinkedFileController(task);
  const transfer = useProgressTransferController(task);
  const lastExportAtMs = useAppStore((s) => s.lastManualExportAtMs);
  const busy = task.running !== null;
  const leavingRef = useRef(false);

  const leave = useCallback(() => {
    if (busy || leavingRef.current) return;
    leavingRef.current = true;
    if (nextScriptLessonId) {
      router.replace({ pathname: "/alphabet/lesson/[id]", params: { id: nextScriptLessonId } });
      return;
    }
    navigateBackOrReplace(router, "/(tabs)");
  }, [busy, nextScriptLessonId, router]);

  useEffect(() => {
    // Right after onboarding there is no previous screen, so back would close the app.
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      leave();
      return true;
    });
    return () => subscription.remove();
  }, [leave]);

  let outcome: SaveOfferOutcome | null = null;
  if (canLinkFile && linked.link) {
    const { error } = linked.link;
    outcome = {
      verified: error === null,
      title: error === null ? "Je voortgang wordt nu bewaard" : "Je bestand is aangemaakt",
      detail: error === null ? describeLinkedFile(linked.link) : LINKED_FILE_ERRORS_NL[error],
    };
  } else if (!canLinkFile && lastExportAtMs !== null) {
    outcome = {
      verified: true,
      title: "Je voortgang is opgeslagen",
      detail: EXPORT_MESSAGES_NL.saved,
    };
  }

  return {
    canLinkFile,
    hasNextLesson: Boolean(nextScriptLessonId),
    busy,
    message: task.message,
    outcome,
    save: () => void (canLinkFile ? linked.chooseFile() : transfer.exportProgress()),
    leave,
  };
}

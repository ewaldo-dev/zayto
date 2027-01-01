import { useState } from "react";
import type { ExamLevel } from "../../../core/config/examLevelOptions";
import { updateUserPreferences } from "../../../core/preferences/userPreferencesActions";
import { usePostSessionExit } from "../../../hooks/usePostSessionExit";
import { useAppStore } from "../../../store/useAppStore";

/** Choice of the pass mark after a passed session. Only "Doorgaan" stores it. */
export function useExamLevelOfferController() {
  const [examLevel, setExamLevel] = useState<ExamLevel>(() => useAppStore.getState().examLevel);
  const [saveFailed, setSaveFailed] = useState(false);
  const { leave, leaveAfter } = usePostSessionExit(false);

  const confirm = () =>
    leaveAfter(() => {
      const isStored =
        examLevel === useAppStore.getState().examLevel || updateUserPreferences({ examLevel });
      setSaveFailed(!isStored);
      return isStored;
    });

  return { examLevel, setExamLevel, saveFailed, confirm, leave };
}

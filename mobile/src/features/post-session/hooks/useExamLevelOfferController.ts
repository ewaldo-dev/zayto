import { useState } from "react";
import type { Href } from "expo-router";
import type { ExamLevel } from "../../../core/config/examLevelOptions";
import { updateUserPreferences } from "../../../core/preferences/userPreferencesActions";
import { type PostSessionDestination, usePostSessionExit } from "../../../hooks/usePostSessionExit";
import { useAppStore } from "../../../store/useAppStore";
import { claimPostSessionOffer } from "../engine/postSessionOfferEngine";
import { buildPostSessionOfferHref } from "../engine/postSessionOfferRoute";

/** The offer after this one is the last screen of the series after the first lesson. */
function claimNextOffer(destination: PostSessionDestination): Href | null {
  const offer = claimPostSessionOffer();
  return offer ? buildPostSessionOfferHref(offer, destination, "first_lesson") : null;
}

/** Choice of the pass mark after the first lesson. Only "Doorgaan" stores it. */
export function useExamLevelOfferController() {
  const [examLevel, setExamLevel] = useState<ExamLevel>(() => useAppStore.getState().examLevel);
  const [saveFailed, setSaveFailed] = useState(false);
  const { leave, leaveAfter } = usePostSessionExit(false, claimNextOffer);

  const confirm = () =>
    leaveAfter(() => {
      const isStored =
        examLevel === useAppStore.getState().examLevel || updateUserPreferences({ examLevel });
      setSaveFailed(!isStored);
      return isStored;
    });

  return { examLevel, setExamLevel, saveFailed, confirm, leave };
}

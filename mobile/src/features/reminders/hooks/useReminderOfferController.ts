import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { reminderRepository } from "../../../core/db/repositories";
import { computeOnboardingProgressPct } from "../../../core/progress/goalGradientModel";
import { usePostSessionExit } from "../../../hooks/usePostSessionExit";
import { useAppStore } from "../../../store/useAppStore";
import { requestReminderDelivery } from "../engine/reminderService";
import { saveReminderPreset } from "../engine/reminderSync";
import { ActiveReminderPreset, DEFAULT_REMINDER_CHOICE } from "../model/reminderPresets";

export type ReminderOfferPhase = "choose" | "confirmed" | "declined";

/** Choice, OS prompt, and outcome of the reminder offer. */
export function useReminderOfferController() {
  const [preset, setPreset] = useState<ActiveReminderPreset>(DEFAULT_REMINDER_CHOICE);
  const [phase, setPhase] = useState<ReminderOfferPhase>("choose");
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const { leave } = usePostSessionExit(busy);
  const { series } = useLocalSearchParams<{ series?: string }>();
  const seriesProgressPct = phase === "choose" ? computeOnboardingProgressPct(2, 3) : 100;
  const flowProgressPct = series === "first_lesson" ? seriesProgressPct : undefined;

  const accept = async () => {
    if (busy) return;
    setBusy(true);
    setSaveFailed(false);
    try {
      const delivery = await requestReminderDelivery();
      useAppStore.getState().setReminderDelivery(delivery);
      if (delivery !== "allowed") {
        // Refused by the OS: keep reminders off and never ask again on this screen.
        setPhase("declined");
        useAppStore.getState().setReminder(reminderRepository.closeOffer());
      } else if (saveReminderPreset(preset)) {
        setPhase("confirmed");
      } else {
        setSaveFailed(true);
      }
    } catch (err) {
      console.warn("Failed to turn on practice reminders:", err);
      setSaveFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return {
    preset,
    setPreset,
    phase,
    busy,
    saveFailed,
    flowProgressPct,
    accept: () => void accept(),
    leave,
  };
}

import { useEffect, useRef, useState } from "react";
import { AppState, Linking } from "react-native";
import type { ReminderPreset } from "../../../core/db/repositories";
import { useAppStore } from "../../../store/useAppStore";
import { readReminderDelivery, requestReminderDelivery } from "../engine/reminderService";
import { saveReminderPreset } from "../engine/reminderSync";
import { describeReminderPreset, REMINDER_BLOCKED_STATUS_NL } from "../model/reminderPresets";

/**
 * Reminder row and sheet in settings. A choice the OS still blocks is kept only while the sheet
 * is open, and is saved as soon as the learner returns with permission.
 */
export function useReminderSettings() {
  const preset = useAppStore((s) => s.reminder.preset);
  const delivery = useAppStore((s) => s.reminderDelivery);
  const [isOpen, setIsOpen] = useState(false);
  const [isBlockedNoticeVisible, setBlockedNoticeVisible] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const pendingPresetRef = useRef<ReminderPreset | null>(null);
  const isBlocked = preset !== "off" && delivery !== null && delivery !== "allowed";

  const close = () => {
    pendingPresetRef.current = null;
    setIsOpen(false);
  };

  const open = () => {
    pendingPresetRef.current = null;
    setSaveFailed(false);
    setBlockedNoticeVisible(isBlocked);
    setIsOpen(true);
  };

  const save = (next: ReminderPreset) => {
    if (saveReminderPreset(next)) close();
    else setSaveFailed(true);
  };

  const select = async (next: ReminderPreset) => {
    if (busy) return;
    setSaveFailed(false);
    if (next === "off") {
      // Turning reminders off never needs the OS, also while it blocks them.
      save(next);
      return;
    }
    setBusy(true);
    try {
      const result = await requestReminderDelivery();
      useAppStore.getState().setReminderDelivery(result);
      if (result === "allowed") {
        save(next);
      } else {
        pendingPresetRef.current = next;
        setBlockedNoticeVisible(true);
      }
    } catch (err) {
      console.warn("Failed to request reminder permission:", err);
      setSaveFailed(true);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") return;
      readReminderDelivery()
        .then((result) => {
          useAppStore.getState().setReminderDelivery(result);
          if (result !== "allowed") return;
          setBlockedNoticeVisible(false);
          const pending = pendingPresetRef.current;
          if (!pending) return;
          pendingPresetRef.current = null;
          if (saveReminderPreset(pending)) setIsOpen(false);
          else setSaveFailed(true);
        })
        .catch((err) => console.warn("Failed to re-check reminder permission:", err));
    });
    return () => subscription.remove();
  }, [isOpen]);

  return {
    preset,
    summary: describeReminderPreset(preset),
    statusText: isBlocked ? REMINDER_BLOCKED_STATUS_NL : undefined,
    isOpen,
    isBlockedNoticeVisible,
    saveFailed,
    busy,
    open,
    close,
    select: (next: ReminderPreset) => void select(next),
    openDeviceSettings: () => void Linking.openSettings().catch(() => {}),
  };
}

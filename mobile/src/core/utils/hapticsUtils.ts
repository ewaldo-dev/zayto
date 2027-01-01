import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

export type NotificationHapticKind = "success" | "warning" | "error";
export type ImpactHapticKind = "light" | "medium" | "heavy";
/** Pulses of the streak screen, which stay lighter than the ones after an answer. */
export type StreakHapticKind = "leaf" | "check" | "milestone";

function resolveImpactStyle(kind: ImpactHapticKind): Haptics.ImpactFeedbackStyle {
  switch (kind) {
    case "medium":
      return Haptics.ImpactFeedbackStyle.Medium;
    case "heavy":
      return Haptics.ImpactFeedbackStyle.Heavy;
    default:
      return Haptics.ImpactFeedbackStyle.Light;
  }
}

function resolveNotificationType(kind: NotificationHapticKind): Haptics.NotificationFeedbackType {
  switch (kind) {
    case "warning":
      return Haptics.NotificationFeedbackType.Warning;
    case "error":
      return Haptics.NotificationFeedbackType.Error;
    default:
      return Haptics.NotificationFeedbackType.Success;
  }
}

let hapticsEnabled = true;

/** Follows the learner's choice, so pure UI components need no access to the store. */
export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = enabled;
}

function canTriggerHaptics(): boolean {
  return hapticsEnabled && Platform.OS !== "web";
}

/**
 * Triggers a light selection haptic without rejecting on web or unsupported devices.
 */
export function triggerSelectionHaptic(): void {
  if (!canTriggerHaptics()) return;
  try {
    void Promise.resolve(Haptics.selectionAsync?.()).catch(() => {});
  } catch {}
}

/**
 * Triggers an impact haptic without rejecting on web or unsupported devices.
 */
export function triggerImpactHaptic(style: ImpactHapticKind = "light"): void {
  if (!canTriggerHaptics()) return;
  try {
    void Promise.resolve(Haptics.impactAsync?.(resolveImpactStyle(style))).catch(() => {});
  } catch {}
}

/**
 * Triggers a notification haptic using a semantic kind so callers never import expo-haptics.
 */
export function triggerNotificationHaptic(kind: NotificationHapticKind = "success"): void {
  if (!canTriggerHaptics()) return;
  try {
    void Promise.resolve(Haptics.notificationAsync?.(resolveNotificationType(kind))).catch(
      () => {}
    );
  } catch {}
}

function playStreakPulse(kind: StreakHapticKind): Promise<void> {
  if (Platform.OS === "android") {
    const { Clock_Tick, Context_Click, Confirm } = Haptics.AndroidHaptics;
    const pulses = { leaf: Clock_Tick, check: Context_Click, milestone: Confirm };
    return Haptics.performAndroidHapticsAsync(pulses[kind]);
  }
  if (kind === "milestone") {
    return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
  const { Soft, Medium } = Haptics.ImpactFeedbackStyle;
  return Haptics.impactAsync(kind === "leaf" ? Soft : Medium);
}

/** Triggers one pulse of the streak screen without rejecting on unsupported devices. */
export function triggerStreakHaptic(kind: StreakHapticKind): void {
  if (!canTriggerHaptics()) return;
  try {
    void Promise.resolve(playStreakPulse(kind)).catch(() => {});
  } catch {}
}

import * as Haptics from "expo-haptics";

export type NotificationHapticKind = "success" | "warning" | "error";

const NOTIFICATION_TYPE_MAP: Record<NotificationHapticKind, Haptics.NotificationFeedbackType> = {
  success: Haptics.NotificationFeedbackType?.Success,
  warning: Haptics.NotificationFeedbackType?.Warning,
  error: Haptics.NotificationFeedbackType?.Error,
};

/**
 * Triggers a light selection haptic without rejecting on web or unsupported devices.
 */
export function triggerSelectionHaptic(): void {
  void Promise.resolve(Haptics.selectionAsync()).catch(() => {});
}

/**
 * Triggers an impact haptic without rejecting on web or unsupported devices.
 */
export function triggerImpactHaptic(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle?.Light
): void {
  void Promise.resolve(Haptics.impactAsync?.(style)).catch(() => {});
}

/**
 * Triggers a notification haptic using a semantic kind so callers never import expo-haptics.
 */
export function triggerNotificationHaptic(kind: NotificationHapticKind = "success"): void {
  const feedbackType = NOTIFICATION_TYPE_MAP[kind];
  void Promise.resolve(Haptics.notificationAsync?.(feedbackType)).catch(() => {});
}

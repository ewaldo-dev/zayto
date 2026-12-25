import * as Haptics from "expo-haptics";

export type NotificationHapticKind = "success" | "warning" | "error";
export type ImpactHapticKind = "light" | "medium" | "heavy";

const NOTIFICATION_TYPE_MAP: Record<NotificationHapticKind, Haptics.NotificationFeedbackType> = {
  success: Haptics.NotificationFeedbackType?.Success,
  warning: Haptics.NotificationFeedbackType?.Warning,
  error: Haptics.NotificationFeedbackType?.Error,
};

const IMPACT_STYLE_MAP: Record<ImpactHapticKind, Haptics.ImpactFeedbackStyle> = {
  light: Haptics.ImpactFeedbackStyle?.Light,
  medium: Haptics.ImpactFeedbackStyle?.Medium,
  heavy: Haptics.ImpactFeedbackStyle?.Heavy,
};

/**
 * Triggers a light selection haptic without rejecting on web or unsupported devices.
 */
export function triggerSelectionHaptic(): void {
  try {
    void Promise.resolve(Haptics.selectionAsync?.()).catch(() => {});
  } catch {}
}

/**
 * Triggers an impact haptic without rejecting on web or unsupported devices.
 */
export function triggerImpactHaptic(
  style: ImpactHapticKind | Haptics.ImpactFeedbackStyle = "light"
): void {
  try {
    const resolved = IMPACT_STYLE_MAP[style as ImpactHapticKind] ?? style;
    void Promise.resolve(Haptics.impactAsync?.(resolved as Haptics.ImpactFeedbackStyle)).catch(
      () => {}
    );
  } catch {}
}

/**
 * Triggers a notification haptic using a semantic kind so callers never import expo-haptics.
 */
export function triggerNotificationHaptic(kind: NotificationHapticKind = "success"): void {
  try {
    const feedbackType = NOTIFICATION_TYPE_MAP[kind];
    void Promise.resolve(Haptics.notificationAsync?.(feedbackType)).catch(() => {});
  } catch {}
}

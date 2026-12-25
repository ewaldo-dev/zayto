import * as Haptics from "expo-haptics";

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

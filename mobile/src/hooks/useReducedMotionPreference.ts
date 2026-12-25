import { useReducedMotion } from "react-native-reanimated";

/**
 * Returns whether the user prefers reduced motion from the OS accessibility settings.
 */
export function useReducedMotionPreference(): boolean {
  return Boolean(useReducedMotion());
}

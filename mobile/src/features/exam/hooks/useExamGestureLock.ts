import { useEffect } from "react";
import { Platform } from "react-native";
import { useNavigation } from "expo-router";

/**
 * Dynamically toggles iOS swipe-back gesture on exam routes:
 * keeps `gestureEnabled: false` while an exam is active (paired with the
 * safe `gestureEnabled: false` route default in `_layout.tsx`), and re-enables
 * swipe-back on non-active states (report, remediation gate, locked view).
 */
export function useExamGestureLock(locked: boolean): void {
  const navigation = useNavigation();

  useEffect(() => {
    if (Platform.OS !== "ios" || typeof navigation?.setOptions !== "function") {
      return;
    }
    navigation.setOptions({ gestureEnabled: !locked });
    return () => {
      navigation.setOptions({ gestureEnabled: true });
    };
  }, [locked, navigation]);
}

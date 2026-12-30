import { useCallback, useRef } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

/**
 * Calls `refresh` when the learner returns to a screen: from another screen, or from outside the
 * app while this screen is in front. Due reviews and "today" change while the app is in memory.
 * The first focus is skipped, because the screen has just read its data. Memoize `refresh`.
 */
export function useRefreshOnReturn(refresh: () => void): void {
  const hasFocusedOnceRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (hasFocusedOnceRef.current) refresh();
      hasFocusedOnceRef.current = true;

      // `inactive` alone is not leaving: iOS reports it for the control center.
      let wasInBackground = false;
      const subscription = AppState.addEventListener("change", (nextState) => {
        if (nextState === "background") {
          wasInBackground = true;
        } else if (nextState === "active" && wasInBackground) {
          wasInBackground = false;
          refresh();
        }
      });
      return () => subscription.remove();
    }, [refresh])
  );
}

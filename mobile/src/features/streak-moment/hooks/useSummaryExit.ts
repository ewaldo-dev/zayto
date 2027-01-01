import { useCallback, useEffect, useRef } from "react";
import { BackHandler, Platform } from "react-native";
import { useFocusEffect, useNavigation } from "expo-router";
import { useAppStore } from "../../../store/useAppStore";
import { isStreakMomentNext, leaveThroughStreakMoment } from "../engine/streakMomentEngine";

/**
 * Every way out of a practice result: wrap the buttons in `leave`. Android back takes the same
 * way, and iOS cannot swipe back while the streak screen comes next. Without a streak screen
 * both keep their normal behaviour.
 */
export function useSummaryExit({ isActive, onBack }: { isActive: boolean; onBack: () => void }) {
  const navigation = useNavigation();
  const onBackRef = useRef(onBack);
  useEffect(() => {
    onBackRef.current = onBack;
  });

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android" || !isActive) return undefined;
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        const isOpen = Boolean(useAppStore.getState().activeStreakMoment);
        if (!isOpen && !isStreakMomentNext()) return false;
        leaveThroughStreakMoment(() => onBackRef.current());
        return true;
      });
      return () => subscription.remove();
    }, [isActive])
  );

  useEffect(() => {
    if (Platform.OS !== "ios" || !isActive || !isStreakMomentNext()) return undefined;
    navigation.setOptions({ gestureEnabled: false });
    return () => navigation.setOptions({ gestureEnabled: true });
  }, [isActive, navigation]);

  const leave = useCallback((action: () => void) => leaveThroughStreakMoment(action), []);
  return { leave };
}

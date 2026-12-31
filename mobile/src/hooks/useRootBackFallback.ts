import { useCallback, useEffect, useRef } from "react";
import { BackHandler, Platform } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";

/**
 * Android back on a focused screen without a previous screen would close the app, for example
 * right after onboarding. It then runs `onBack`; with a previous screen nothing changes.
 */
export function useRootBackFallback(isActive: boolean, onBack: () => void): void {
  const router = useRouter();
  const latestRef = useRef({ router, onBack });
  useEffect(() => {
    latestRef.current = { router, onBack };
  });

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android" || !isActive) return undefined;
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        if (latestRef.current.router.canGoBack()) return false;
        latestRef.current.onBack();
        return true;
      });
      return () => subscription.remove();
    }, [isActive])
  );
}

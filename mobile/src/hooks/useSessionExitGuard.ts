import { useCallback, useEffect, useRef } from "react";
import { Alert, BackHandler, Platform } from "react-native";
import { useFocusEffect, useNavigation } from "expo-router";
import { useRootBackFallback } from "./useRootBackFallback";

export interface UseSessionExitGuardOptions {
  enabled: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirmExit: () => void;
}

export interface SessionExitGuard {
  requestExit: () => void;
}

/**
 * Shared exit-confirmation guard for active study sessions:
 * - Prompts with a native Alert ("Doorgaan" / "Stoppen") when `enabled` is true.
 * - Intercepts Android hardware back / edge-swipe only while the screen is focused.
 * - Without progress it only steps in when Android back would close the app.
 * - Disables iOS swipe-back gesture while `enabled` is true so canvas/writing gestures
 *   cannot accidentally dismiss an active session.
 * - Falls back to window.confirm on web preview.
 */
export function useSessionExitGuard(options: UseSessionExitGuardOptions): SessionExitGuard {
  const { enabled } = options;
  const navigation = useNavigation();
  const latestRef = useRef(options);
  useEffect(() => {
    latestRef.current = options;
  });
  const promptOpenRef = useRef(false);

  const requestExit = useCallback(() => {
    const current = latestRef.current;
    if (!current.enabled) {
      current.onConfirmExit();
      return;
    }
    if (promptOpenRef.current) return;

    if (Platform.OS === "web") {
      const confirmFn =
        typeof globalThis !== "undefined" && typeof globalThis.confirm === "function"
          ? globalThis.confirm
          : null;
      if (!confirmFn || confirmFn(`${current.title}\n\n${current.message}`)) {
        current.onConfirmExit();
      }
      return;
    }

    promptOpenRef.current = true;
    const release = () => {
      promptOpenRef.current = false;
    };

    Alert.alert(
      current.title,
      current.message,
      [
        {
          text: current.cancelLabel ?? "Doorgaan",
          style: "cancel",
          onPress: release,
        },
        {
          text: current.confirmLabel ?? "Stoppen",
          style: "destructive",
          onPress: () => {
            release();
            latestRef.current.onConfirmExit();
          },
        },
      ],
      {
        cancelable: true,
        onDismiss: release,
      }
    );
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android" || !enabled) return undefined;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (!latestRef.current.enabled) return false;
        requestExit();
        return true;
      });
      return () => sub.remove();
    }, [enabled, requestExit])
  );

  useRootBackFallback(!enabled, options.onConfirmExit);

  useEffect(() => {
    if (Platform.OS !== "ios" || !enabled || typeof navigation?.setOptions !== "function") return;
    navigation.setOptions({ gestureEnabled: false });
    return () => {
      navigation.setOptions({ gestureEnabled: true });
    };
  }, [enabled, navigation]);

  return { requestExit };
}

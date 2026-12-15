import { useEffect, useState } from "react";
import { Keyboard, KeyboardEvent, Platform } from "react-native";
import { Easing, useSharedValue, withTiming } from "react-native-reanimated";

/**
 * Computes the extra outer bottom padding needed above the soft keyboard.
 * - On iOS: returns the full keyboard height because iOS never resizes the window.
 * - On Android: returns 0 because Android adjustResize already shrinks the native
 *   viewport; adding extra outer paddingBottom causes double-padding and clips inputs.
 */
export function computeEffectiveKeyboardHeight(
  platformOs: string,
  rawKeyboardHeight: number
): number {
  const safeRaw = Math.max(0, Math.round(rawKeyboardHeight));
  if (safeRaw === 0) return 0;
  return platformOs === "ios" ? safeRaw : 0;
}

/**
 * Cross-platform keyboard height hook providing a smooth Reanimated SharedValue
 * for iOS keyboard lift and live isKeyboardVisible state on both iOS and Android.
 */
export function useKeyboardHeight() {
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const keyboardHeightSv = useSharedValue(0);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const onShow = (e: KeyboardEvent) => {
      const raw = Math.max(0, Math.round(e.endCoordinates?.height ?? 0));
      const effective = computeEffectiveKeyboardHeight(Platform.OS, raw);
      setIsKeyboardVisible(raw > 0);
      setKeyboardHeight(effective);
      keyboardHeightSv.value = withTiming(effective, {
        duration: Platform.OS === "ios" ? Math.min(260, e.duration || 220) : 0,
        easing: Easing.out(Easing.cubic),
      });
    };

    const onHide = (e?: KeyboardEvent) => {
      setIsKeyboardVisible(false);
      setKeyboardHeight(0);
      keyboardHeightSv.value = withTiming(0, {
        duration: Platform.OS === "ios" ? Math.min(240, e?.duration || 200) : 0,
        easing: Easing.out(Easing.cubic),
      });
    };

    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [keyboardHeightSv]);

  return {
    keyboardHeight,
    isKeyboardVisible,
    keyboardHeightSv,
  };
}

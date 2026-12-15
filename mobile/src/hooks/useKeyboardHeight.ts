import { useEffect, useRef, useState } from "react";
import { Dimensions, Keyboard, KeyboardEvent, Platform, ScaledSize } from "react-native";
import { Easing, useSharedValue, withTiming } from "react-native-reanimated";

/**
 * Cross-platform keyboard height hook providing a smooth Reanimated SharedValue
 * and React state on iOS and Android. On Android, subtracts any window shrink
 * already applied by adjustResize so layouts never double-pad or clip submit buttons.
 */
export function useKeyboardHeight() {
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const keyboardHeightSv = useSharedValue(0);
  const baselineWindowHeightRef = useRef(Dimensions.get("window").height);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const dimSub = Dimensions.addEventListener("change", ({ window }: { window: ScaledSize }) => {
      if (window.height > baselineWindowHeightRef.current) {
        baselineWindowHeightRef.current = window.height;
      }
    });

    const onShow = (e: KeyboardEvent) => {
      const rawHeight = Math.max(0, Math.round(e.endCoordinates?.height ?? 0));
      let effectiveHeight = rawHeight;
      if (Platform.OS === "android") {
        const currentWindowHeight = Dimensions.get("window").height;
        const windowShrink = Math.max(
          0,
          Math.round(baselineWindowHeightRef.current - currentWindowHeight)
        );
        effectiveHeight = Math.max(0, rawHeight - windowShrink);
      }
      setIsKeyboardVisible(rawHeight > 0);
      setKeyboardHeight(effectiveHeight);
      keyboardHeightSv.value = withTiming(effectiveHeight, {
        duration: Platform.OS === "ios" ? Math.min(260, e.duration || 220) : 180,
        easing: Easing.out(Easing.cubic),
      });
    };

    const onHide = (e?: KeyboardEvent) => {
      const currentWindowHeight = Dimensions.get("window").height;
      if (currentWindowHeight > baselineWindowHeightRef.current) {
        baselineWindowHeightRef.current = currentWindowHeight;
      }
      setIsKeyboardVisible(false);
      setKeyboardHeight(0);
      keyboardHeightSv.value = withTiming(0, {
        duration: Platform.OS === "ios" ? Math.min(240, e?.duration || 200) : 160,
        easing: Easing.out(Easing.cubic),
      });
    };

    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);

    return () => {
      dimSub.remove();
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

import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, KeyboardEvent, LayoutChangeEvent, Platform } from "react-native";
import { Easing, useSharedValue, withTiming } from "react-native-reanimated";

const ORIENTATION_WIDTH_DELTA_DP = 40;

/**
 * Computes the extra outer bottom padding needed above the soft keyboard.
 * - On iOS: returns the full keyboard height because iOS never resizes the window.
 * - On Android: subtracts any actual container height shrink already applied by
 *   adjustResize so classic devices never double-pad while edge-to-edge Android 15+
 *   devices lift properly above the IME. Returns 0 when container bounds are omitted.
 */
export function computeEffectiveKeyboardHeight(
  platformOs: string,
  rawKeyboardHeight: number,
  maxContainerHeight?: number,
  currentContainerHeight?: number
): number {
  const safeRaw = Math.max(0, Math.round(rawKeyboardHeight));
  if (safeRaw === 0) return 0;
  if (platformOs === "ios") return safeRaw;
  if (
    typeof maxContainerHeight === "number" &&
    typeof currentContainerHeight === "number" &&
    maxContainerHeight > 0 &&
    currentContainerHeight > 0
  ) {
    const actualShrink = Math.max(0, Math.round(maxContainerHeight - currentContainerHeight));
    return Math.max(0, safeRaw - actualShrink);
  }
  return 0;
}

/**
 * Cross-platform keyboard height hook providing a smooth Reanimated SharedValue
 * for keyboard lift, live isKeyboardVisible state, and an optional onContainerLayout
 * handler so Android edge-to-edge screens lift without double-padding adjustResize.
 */
export function useKeyboardHeight() {
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const keyboardHeightSv = useSharedValue(0);

  const lastWidthRef = useRef(0);
  const maxContainerHeightRef = useRef(0);
  const currentContainerHeightRef = useRef(0);
  const rawKeyboardHeightRef = useRef(0);
  const animDurationRef = useRef(0);

  const syncEffectiveHeight = useCallback((durationMs?: number) => {
    const raw = rawKeyboardHeightRef.current;
    const effective = computeEffectiveKeyboardHeight(
      Platform.OS,
      raw,
      maxContainerHeightRef.current,
      currentContainerHeightRef.current
    );
    animDurationRef.current = durationMs ?? (Platform.OS === "ios" ? 220 : 0);
    setIsKeyboardVisible(raw > 0);
    setKeyboardHeight(effective);
  }, []);

  useEffect(() => {
    keyboardHeightSv.value = withTiming(keyboardHeight, {
      duration: animDurationRef.current,
      easing: Easing.out(Easing.cubic),
    });
  }, [keyboardHeight, keyboardHeightSv]);

  const onContainerLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const width = Math.round(event.nativeEvent.layout.width);
      const height = Math.round(event.nativeEvent.layout.height);
      if (height <= 0) return;

      const widthChanged =
        lastWidthRef.current > 0 &&
        width > 0 &&
        Math.abs(width - lastWidthRef.current) > ORIENTATION_WIDTH_DELTA_DP;

      if (widthChanged) {
        lastWidthRef.current = width;
        maxContainerHeightRef.current = height;
      } else {
        if (width > 0 && lastWidthRef.current === 0) {
          lastWidthRef.current = width;
        }
        if (height > maxContainerHeightRef.current) {
          maxContainerHeightRef.current = height;
        }
      }

      currentContainerHeightRef.current = height;
      if (rawKeyboardHeightRef.current > 0) {
        syncEffectiveHeight(Platform.OS === "ios" ? 120 : 0);
      }
    },
    [syncEffectiveHeight]
  );

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const onShow = (e: KeyboardEvent) => {
      rawKeyboardHeightRef.current = Math.max(0, Math.round(e.endCoordinates?.height ?? 0));
      const dur = Platform.OS === "ios" ? Math.min(260, e.duration || 220) : 0;
      syncEffectiveHeight(dur);
    };

    const onHide = (e?: KeyboardEvent) => {
      rawKeyboardHeightRef.current = 0;
      const dur = Platform.OS === "ios" ? Math.min(240, e?.duration || 200) : 0;
      syncEffectiveHeight(dur);
    };

    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [syncEffectiveHeight]);

  return {
    keyboardHeight,
    isKeyboardVisible,
    keyboardHeightSv,
    onContainerLayout,
  };
}

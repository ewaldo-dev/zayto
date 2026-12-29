import { useCallback, useEffect, useRef, useState } from "react";
import { Dimensions, Keyboard, KeyboardEvent, Platform, View } from "react-native";
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

/** Minimal view surface needed to measure the container inside its window. */
export interface KeyboardMeasurableView {
  measureInWindow: (
    callback: (x: number, y: number, width: number, height: number) => void
  ) => void;
}

type MeasurableHost = React.ComponentRef<typeof View>;

/**
 * Computes the extra bottom padding a container needs to clear the soft keyboard.
 *
 * - iOS never resizes the window, so the full keyboard height applies.
 * - Android measures the real overlap: the keyboard occupies the bottom
 *   `keyboardHeight` pixels of the (possibly resized) window, so a container that
 *   adjustResize already shrank above it needs 0 extra padding, while an edge-to-edge
 *   container still extends under the IME and receives the measured overlap.
 *   Because nothing here is derived from a historical maximum, mounting with an open
 *   keyboard or running in split-screen yields the correct lift.
 */
export function computeKeyboardLift(
  platformOs: string,
  keyboardHeight: number,
  containerBottomInWindow?: number | null,
  windowBottomInWindow?: number | null
): number {
  const safeKeyboardHeight = Math.max(0, Math.round(keyboardHeight));
  if (safeKeyboardHeight === 0) return 0;
  if (platformOs === "ios") return safeKeyboardHeight;

  if (
    typeof containerBottomInWindow !== "number" ||
    typeof windowBottomInWindow !== "number" ||
    containerBottomInWindow <= 0 ||
    windowBottomInWindow <= 0
  ) {
    return 0;
  }

  const keyboardTopInWindow = windowBottomInWindow - safeKeyboardHeight;
  const overlap = Math.round(containerBottomInWindow - keyboardTopInWindow);
  return Math.max(0, Math.min(safeKeyboardHeight, overlap));
}

export interface ModalBaseline {
  width: number;
  bottom: number;
}

const MODAL_BASELINE_WIDTH_TOLERANCE_DP = 20;

function matchesOrientation(width: number, window: { width: number; height: number }): boolean {
  return Math.abs(width - window.width) <= Math.abs(width - window.height);
}

/**
 * Returns the window height only when `Dimensions` already reflects the orientation the modal
 * was just measured in. Android can emit `keyboardDidShow` before or after `Dimensions` rotates
 * and reports the visible width without cutout or navigation bar, so widths are compared by
 * orientation instead of equality.
 */
export function resolveTrustedWindowBottom(
  window: { width: number; height: number },
  rootWidth: number,
  eventWidth?: number | null
): number | null {
  if (window.width <= 0 || window.height <= 0 || rootWidth <= 0) return null;
  if (!matchesOrientation(rootWidth, window)) return null;
  if (typeof eventWidth === "number" && eventWidth > 0 && !matchesOrientation(eventWidth, window)) {
    return null;
  }
  return window.height;
}

/**
 * Tracks the pre-keyboard modal root bottom edge keyed by width so Android
 * `adjustResize` (where `onLayout` with the shrunk height can fire 1-2 frames
 * before `keyboardDidShow`) never overwrites the baseline with a smaller height.
 * Rotating with an open keyboard re-anchors to `trustedWindowBottom`; without one the previous
 * baseline stays until a later measurement can be trusted.
 */
export function updateModalBaseline(
  prev: ModalBaseline | null,
  nextWidth: number,
  nextBottom: number,
  keyboardOpen: boolean,
  trustedWindowBottom?: number | null
): ModalBaseline | null {
  if (nextWidth <= 0 || nextBottom <= 0) return prev;
  if (!prev) {
    return keyboardOpen ? null : { width: nextWidth, bottom: nextBottom };
  }
  const widthChanged = Math.abs(nextWidth - prev.width) > MODAL_BASELINE_WIDTH_TOLERANCE_DP;
  if (widthChanged) {
    if (!keyboardOpen) return { width: nextWidth, bottom: nextBottom };
    return trustedWindowBottom
      ? { width: nextWidth, bottom: Math.max(nextBottom, trustedWindowBottom) }
      : prev;
  }
  return { width: prev.width, bottom: Math.max(prev.bottom, nextBottom) };
}

export interface UseKeyboardHeightOptions {
  /**
   * Set when the measured container lives inside a `<Modal>`: the modal has its own
   * window, so the modal root (attach `rootRef`) is tracked as a width-keyed
   * pre-keyboard baseline instead of the app window height.
   */
  insideModal?: boolean;
}

/**
 * Cross-platform keyboard lift hook. It measures the container with `measureInWindow`
 * (attach `containerRef` with `collapsable={false}`) and re-measures on every keyboard
 * event and container layout, so the lift always reflects the current overlap.
 */
export function useKeyboardHeight(options?: UseKeyboardHeightOptions) {
  const insideModal = Boolean(options?.insideModal);

  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const keyboardHeightSv = useSharedValue(0);
  const keyboardLiftStyle = useAnimatedStyle(() => ({
    paddingBottom: keyboardHeightSv.value,
  }));

  const containerRef = useRef<MeasurableHost | null>(null);
  const rootRef = useRef<MeasurableHost | null>(null);
  const containerBottomRef = useRef<number | null>(null);
  const rootBottomRef = useRef<number | null>(null);
  const modalBaselineRef = useRef<ModalBaseline | null>(null);
  const rawKeyboardHeightRef = useRef(0);
  const keyboardEventWidthRef = useRef<number | null>(null);
  const animDurationRef = useRef(0);
  const isMountedRef = useRef(true);

  const applyLift = useCallback(
    (durationMs?: number) => {
      const raw = rawKeyboardHeightRef.current;
      const windowBottom = insideModal
        ? (modalBaselineRef.current?.bottom ?? rootBottomRef.current)
        : Dimensions.get("window").height;
      const lift = computeKeyboardLift(Platform.OS, raw, containerBottomRef.current, windowBottom);
      animDurationRef.current = durationMs ?? (Platform.OS === "ios" ? 220 : 0);
      setIsKeyboardVisible(raw > 0);
      setKeyboardHeight(lift);
    },
    [insideModal]
  );

  const measureAndApply = useCallback(
    (durationMs?: number) => {
      const container = containerRef.current as KeyboardMeasurableView | null;
      if (!container || typeof container.measureInWindow !== "function") {
        applyLift(durationMs);
        return;
      }

      container.measureInWindow((_x, y, _width, height) => {
        if (!isMountedRef.current) return;
        containerBottomRef.current = y + height;
        const root = rootRef.current as KeyboardMeasurableView | null;
        if (insideModal && root && typeof root.measureInWindow === "function") {
          root.measureInWindow((_rootX, rootY, rootWidth, rootHeight) => {
            if (!isMountedRef.current) return;
            const rootBottom = rootY + rootHeight;
            rootBottomRef.current = rootBottom;
            modalBaselineRef.current = updateModalBaseline(
              modalBaselineRef.current,
              rootWidth,
              rootBottom,
              rawKeyboardHeightRef.current > 0,
              resolveTrustedWindowBottom(
                Dimensions.get("window"),
                rootWidth,
                keyboardEventWidthRef.current
              )
            );
            applyLift(durationMs);
          });
          return;
        }
        applyLift(durationMs);
      });
    },
    [applyLift, insideModal]
  );

  const onContainerLayout = useCallback(() => {
    measureAndApply(Platform.OS === "ios" ? 120 : 0);
  }, [measureAndApply]);

  useEffect(() => {
    keyboardHeightSv.set(
      withTiming(keyboardHeight, {
        duration: animDurationRef.current,
        easing: Easing.out(Easing.cubic),
      })
    );
  }, [keyboardHeight, keyboardHeightSv]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    // Android sends no new keyboard event when the height stays equal after a rotation.
    const sub = Dimensions.addEventListener("change", () => {
      keyboardEventWidthRef.current = null;
      if (rawKeyboardHeightRef.current > 0) {
        measureAndApply(0);
      }
    });
    return () => sub.remove();
  }, [measureAndApply]);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const onShow = (e: KeyboardEvent) => {
      rawKeyboardHeightRef.current = Math.max(0, Math.round(e.endCoordinates?.height ?? 0));
      keyboardEventWidthRef.current = e.endCoordinates?.width ?? null;
      const dur = Platform.OS === "ios" ? Math.min(260, e.duration || 220) : 0;
      measureAndApply(dur);
    };

    const onHide = (e?: KeyboardEvent) => {
      rawKeyboardHeightRef.current = 0;
      keyboardEventWidthRef.current = null;
      const dur = Platform.OS === "ios" ? Math.min(240, e?.duration || 200) : 0;
      applyLift(dur);
    };

    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);

    // Mount with an already open keyboard (restored focus, split-screen): apply its metrics.
    const metrics = Keyboard.metrics?.();
    if (metrics && metrics.height > 0) {
      rawKeyboardHeightRef.current = Math.round(metrics.height);
      measureAndApply(0);
    }

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [applyLift, measureAndApply]);

  return {
    keyboardHeight,
    isKeyboardVisible,
    keyboardHeightSv,
    keyboardLiftStyle,
    containerRef,
    rootRef,
    onContainerLayout,
  };
}

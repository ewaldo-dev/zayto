import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { ChevronDown } from "lucide-react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { SURAYT_FONTS } from "@/theme/typography";

export const SCROLL_OVERFLOW_HINT_HIDE_THRESHOLD = 12;
export const SCROLL_OVERFLOW_HINT_SHOW_THRESHOLD = 32;

const HINT_FADE_HEIGHT = 14;
const HINT_SLIDE_OFFSET = 6;
const HINT_ANIMATION_MS = 150;

export interface ScrollOverflowMetrics {
  viewportHeight: number;
  contentHeight: number;
  scrollOffsetY: number;
  wasVisible: boolean;
}

/**
 * Computes whether the bottom scroll-overflow hint should be visible using
 * hysteresis (hide <= 12dp, show >= 32dp) and overscroll clamping so small
 * bounces never cause mount/unmount or opacity flicker.
 */
export function computeScrollOverflowHintVisible({
  viewportHeight,
  contentHeight,
  scrollOffsetY,
  wasVisible,
}: ScrollOverflowMetrics): boolean {
  if (viewportHeight <= 0 || contentHeight <= 0) {
    return false;
  }
  const maxScrollY = contentHeight - viewportHeight;
  if (maxScrollY <= SCROLL_OVERFLOW_HINT_HIDE_THRESHOLD) {
    return false;
  }
  const clampedOffset = Math.min(Math.max(scrollOffsetY, 0), maxScrollY);
  const distanceFromBottom = maxScrollY - clampedOffset;

  return wasVisible
    ? distanceFromBottom > SCROLL_OVERFLOW_HINT_HIDE_THRESHOLD
    : distanceFromBottom >= SCROLL_OVERFLOW_HINT_SHOW_THRESHOLD;
}

export interface UseScrollOverflowHintOptions {
  enabled?: boolean;
  resetKey?: string | number | null;
}

export interface ScrollOverflowHintBindings {
  isHintVisible: boolean;
  onLayout: (event: LayoutChangeEvent) => void;
  onContentSizeChange: (width: number, height: number) => void;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  reset: () => void;
}

/**
 * Tracks ScrollView/FlatList viewport, content height, and scroll offset with
 * hysteresis. Resets only scrollOffsetY on resetKey changes so equal-height
 * content swaps never stall waiting for onContentSizeChange.
 */
export function useScrollOverflowHint({
  enabled = true,
  resetKey,
}: UseScrollOverflowHintOptions = {}): ScrollOverflowHintBindings {
  const viewportHeightRef = useRef(0);
  const contentHeightRef = useRef(0);
  const scrollOffsetYRef = useRef(0);
  const isHintVisibleRef = useRef(false);
  const resetRafRef = useRef<number | null>(null);

  const [isHintVisible, setIsHintVisible] = useState(false);

  const setHintVisibleIfChanged = useCallback((next: boolean) => {
    if (isHintVisibleRef.current !== next) {
      isHintVisibleRef.current = next;
      setIsHintVisible(next);
    }
  }, []);

  const recompute = useCallback(() => {
    if (!enabled) {
      setHintVisibleIfChanged(false);
      return;
    }
    const next = computeScrollOverflowHintVisible({
      viewportHeight: viewportHeightRef.current,
      contentHeight: contentHeightRef.current,
      scrollOffsetY: scrollOffsetYRef.current,
      wasVisible: isHintVisibleRef.current,
    });
    setHintVisibleIfChanged(next);
  }, [enabled, setHintVisibleIfChanged]);

  const cancelPendingReset = useCallback(() => {
    if (resetRafRef.current !== null) {
      cancelAnimationFrame(resetRafRef.current);
      resetRafRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    scrollOffsetYRef.current = 0;
    cancelPendingReset();
    // Defer recompute one frame so onContentSizeChange updates contentHeightRef before animating.
    resetRafRef.current = requestAnimationFrame(() => {
      resetRafRef.current = null;
      recompute();
    });
  }, [cancelPendingReset, recompute]);

  useEffect(() => {
    return cancelPendingReset;
  }, [cancelPendingReset]);

  const prevResetKeyRef = useRef(resetKey);
  useEffect(() => {
    if (prevResetKeyRef.current !== resetKey) {
      prevResetKeyRef.current = resetKey;
      reset();
    }
  }, [resetKey, reset]);

  useEffect(() => {
    recompute();
  }, [enabled, recompute]);

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      viewportHeightRef.current = event.nativeEvent.layout.height;
      recompute();
    },
    [recompute]
  );

  const onContentSizeChange = useCallback(
    (_width: number, height: number) => {
      contentHeightRef.current = height;
      recompute();
    },
    [recompute]
  );

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
      scrollOffsetYRef.current = contentOffset.y;
      if (layoutMeasurement?.height && layoutMeasurement.height > 0) {
        viewportHeightRef.current = layoutMeasurement.height;
      }
      if (contentSize?.height && contentSize.height > 0) {
        contentHeightRef.current = contentSize.height;
      }
      recompute();
    },
    [recompute]
  );

  return {
    isHintVisible,
    onLayout,
    onContentSizeChange,
    onScroll,
    reset,
  };
}

export type ScrollOverflowHintTone = "elevated" | "canvas";

export interface ScrollOverflowHintProps {
  visible: boolean;
  tone?: ScrollOverflowHintTone;
  bottomInset?: number;
  label?: string;
  testID?: string;
}

/**
 * Always-mounted, pointer-transparent absolute bottom overlay indicating that
 * more scrollable content lies below. Animates opacity and translateY only so
 * it never changes the ScrollView viewport height.
 */
export const ScrollOverflowHint: React.FC<ScrollOverflowHintProps> = ({
  visible,
  tone = "elevated",
  bottomInset = 8,
  label = "Scroll voor meer",
  testID,
}) => {
  const theme = useSuryoyeTheme();
  const reducedMotion = useReducedMotion();
  const rawId = useId();
  const gradientId = `scrollHintFade_${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const surfaceColor = tone === "canvas" ? theme.background : theme.surfaceElevated;
  const opacity = useSharedValue(visible ? 1 : 0);
  const translateY = useSharedValue(visible ? 0 : HINT_SLIDE_OFFSET);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const targetOpacity = visible ? 1 : 0;
    const targetTranslateY = visible ? 0 : HINT_SLIDE_OFFSET;
    if (reducedMotion) {
      opacity.value = targetOpacity;
      translateY.value = targetTranslateY;
    } else {
      opacity.value = withTiming(targetOpacity, { duration: HINT_ANIMATION_MS });
      translateY.value = withTiming(targetTranslateY, { duration: HINT_ANIMATION_MS });
    }
    return () => {
      cancelAnimation(opacity);
      cancelAnimation(translateY);
    };
  }, [visible, reducedMotion, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View
      testID={testID}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.overlay, animatedStyle]}
    >
      <Svg width="100%" height={HINT_FADE_HEIGHT} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={surfaceColor} stopOpacity="0" />
            <Stop offset="1" stopColor={surfaceColor} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height={HINT_FADE_HEIGHT} fill={`url(#${gradientId})`} />
      </Svg>
      <View
        style={[styles.labelBar, { backgroundColor: surfaceColor, paddingBottom: bottomInset }]}
      >
        <ChevronDown size={14} color={theme.textMuted} />
        <Text style={[styles.labelText, { color: theme.textMuted }]}>{label}</Text>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  labelBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingTop: 2,
  },
  labelText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
  },
});

import React, { useCallback, useEffect } from "react";
import {
  AccessibilityValue,
  LayoutChangeEvent,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSuryoyeTheme } from "@/theme/colors";

export interface SmoothProgressBarProps {
  progressPct: number;
  /** Where the fill starts on the first render, to show what was just gained. */
  fromPct?: number;
  trackColor?: string;
  fillColor?: string;
  height?: number;
  radius?: number;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  accessibilityValue?: AccessibilityValue;
  style?: StyleProp<ViewStyle>;
}

/**
 * Clamps a progress percentage to [0, 100], returning 0 for non-finite inputs (e.g. NaN).
 */
export function clampProgressPct(progressPct: number): number {
  if (!Number.isFinite(progressPct)) return 0;
  return Math.max(0, Math.min(100, progressPct));
}

/**
 * Calm, ease-out animated linear progress bar shared across script, review,
 * vocabulary, exam, and reading flows.
 * Uses a percentage fallback before the first `onLayout` (and in Jest) so frame 0
 * never jumps, then switches to pure GPU `translateX` with zero per-frame Yoga relayouts.
 */
export const SmoothProgressBar: React.FC<SmoothProgressBarProps> = ({
  progressPct,
  fromPct = progressPct,
  trackColor,
  fillColor,
  height = 7,
  radius = 999,
  fullWidth = false,
  accessibilityLabel,
  accessibilityValue,
  style,
}) => {
  const theme = useSuryoyeTheme();
  const reducedMotion = Boolean(useReducedMotion());
  const clamped = clampProgressPct(progressPct);
  const capRadius = Math.min(radius, height / 2);
  const animatedProgress = useSharedValue(reducedMotion ? clamped : clampProgressPct(fromPct));
  const trackWidth = useSharedValue(0);

  useEffect(() => {
    animatedProgress.set(
      reducedMotion
        ? clamped
        : withTiming(clamped, {
            duration: 260,
            easing: Easing.out(Easing.cubic),
          })
    );
  }, [clamped, animatedProgress, reducedMotion]);

  useEffect(() => {
    return () => {
      cancelAnimation(animatedProgress);
    };
  }, [animatedProgress]);

  const handleTrackLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextWidth = event.nativeEvent.layout.width;
      if (Number.isFinite(nextWidth) && nextWidth > 0) {
        trackWidth.set(nextWidth);
      }
    },
    [trackWidth]
  );

  const fillStyle = useAnimatedStyle(() => {
    const p = animatedProgress.value;
    const widthPx = trackWidth.value;
    if (widthPx > 0) {
      const minPct = Math.min(100, (height / widthPx) * 100);
      const effectivePct = p > 0 ? Math.max(p, minPct) : 0;
      return {
        width: widthPx,
        minWidth: 0,
        transform: [{ translateX: -widthPx * (1 - effectivePct / 100) }],
        opacity: p <= 0 ? 0 : 1,
      };
    }
    return {
      width: `${p}%`,
      minWidth: p > 0 ? height : 0,
      opacity: p <= 0 ? 0 : 1,
    };
  }, [animatedProgress, trackWidth, height]);

  return (
    <View
      accessible
      onLayout={handleTrackLayout}
      style={[
        styles.track,
        {
          backgroundColor: trackColor ?? theme.border,
          height,
          minHeight: height,
          maxHeight: height,
          borderRadius: radius,
        },
        fullWidth ? styles.fullWidth : styles.stretch,
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={accessibilityValue ?? { min: 0, max: 100, now: Math.round(clamped) }}
    >
      <Animated.View
        style={[
          styles.fill,
          { backgroundColor: fillColor ?? theme.primaryIndicator, borderRadius: capRadius },
          fillStyle,
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    overflow: "hidden",
  },
  stretch: {
    flex: 1,
  },
  // No `flex: 0`: on web that sets a percentage basis, which leaves the fill 0 px high.
  fullWidth: {
    width: "100%",
  },
  fill: {
    height: "100%",
  },
});

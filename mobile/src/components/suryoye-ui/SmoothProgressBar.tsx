import React, { useEffect } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSuryoyeTheme } from "../../theme/colors";

export interface SmoothProgressBarProps {
  progressPct: number;
  trackColor?: string;
  fillColor?: string;
  height?: number;
  radius?: number;
  fullWidth?: boolean;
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
 * vocabulary, and reading exercise flows.
 */
export const SmoothProgressBar: React.FC<SmoothProgressBarProps> = ({
  progressPct,
  trackColor,
  fillColor,
  height = 7,
  radius = 999,
  fullWidth = false,
  style,
}) => {
  const theme = useSuryoyeTheme();
  const clamped = clampProgressPct(progressPct);
  const animatedProgress = useSharedValue(clamped);

  useEffect(() => {
    animatedProgress.value = withTiming(clamped, {
      duration: 260,
      easing: Easing.out(Easing.cubic),
    });
  }, [clamped, animatedProgress]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${animatedProgress.value}%`,
  }));

  return (
    <View
      style={[
        styles.track,
        { backgroundColor: trackColor ?? theme.border, height, borderRadius: radius },
        fullWidth && styles.fullWidth,
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
    >
      <Animated.View
        style={[
          styles.fill,
          { backgroundColor: fillColor ?? theme.primary, borderRadius: radius },
          fillStyle,
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    flex: 1,
    overflow: "hidden",
  },
  fullWidth: {
    flex: 0,
    width: "100%",
  },
  fill: {
    height: "100%",
  },
});

import React, { useEffect } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSuryoyeTheme } from "@/theme/colors";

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
 * vocabulary, exam, and reading flows. Animates percentage width on the UI thread
 * with an explicit pill cap radius so both ends stay cleanly rounded at every
 * percentage without first-paint `onLayout` flashes.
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
  const reducedMotion = Boolean(useReducedMotion());
  const clamped = clampProgressPct(progressPct);
  const capRadius = Math.min(radius, height / 2);
  const animatedProgress = useSharedValue(clamped);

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

  const fillStyle = useAnimatedStyle(() => {
    const p = animatedProgress.value;
    return {
      width: `${p}%`,
      minWidth: p > 0 ? height : 0,
      opacity: p <= 0 ? 0 : Math.min(1, p / 2),
    };
  }, [animatedProgress, height]);

  return (
    <View
      style={[
        styles.track,
        { backgroundColor: trackColor ?? theme.border, height, borderRadius: radius },
        fullWidth && styles.fullWidth,
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
    >
      <Animated.View
        style={[
          styles.fill,
          { backgroundColor: fillColor ?? theme.primary, borderRadius: capRadius },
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

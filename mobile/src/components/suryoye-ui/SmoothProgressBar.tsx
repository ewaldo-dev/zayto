import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSuryoyeTheme } from "../../theme/colors";

interface SmoothProgressBarProps {
  progressPct: number;
  trackColor?: string;
  fillColor?: string;
}

/**
 * Calm, ease-out animated linear progress bar shared across script and vocabulary lessons.
 */
export const SmoothProgressBar: React.FC<SmoothProgressBarProps> = ({
  progressPct,
  trackColor,
  fillColor,
}) => {
  const theme = useSuryoyeTheme();
  const clamped = Math.max(0, Math.min(100, progressPct));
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
      style={[styles.track, { backgroundColor: trackColor ?? theme.border }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
    >
      <Animated.View
        style={[styles.fill, { backgroundColor: fillColor ?? theme.primary }, fillStyle]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    flex: 1,
    height: 7,
    borderRadius: 999,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 999,
  },
});

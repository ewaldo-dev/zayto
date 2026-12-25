import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useReducedMotionPreference } from "../../../hooks/useReducedMotionPreference";
import { useSuryoyeTheme } from "../../../theme/colors";
import { RADII, SPACING } from "../../../theme/tokens";

/**
 * Warm parchment skeleton loader matching the exact geometry of the Voortgang
 * screen (Hero card, Week card, and two Passport stage cards).
 */
export const StatsSkeleton: React.FC = () => {
  const theme = useSuryoyeTheme();
  const reduceMotion = useReducedMotionPreference();
  const shimmer = useSharedValue(0.6);

  useEffect(() => {
    if (reduceMotion) {
      shimmer.value = 1;
      return;
    }
    shimmer.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 750, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.55, { duration: 750, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, [reduceMotion, shimmer]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: shimmer.value,
  }));

  const baseColor = theme.surface;
  const cardBg = theme.surfaceElevated;
  const border = theme.border;

  return (
    <View accessibilityLabel="Voortgang laden" accessibilityRole="progressbar">
      {/* Hero card skeleton */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
        <View style={styles.heroTop}>
          <Animated.View
            style={[styles.ringPlaceholder, { backgroundColor: baseColor }, pulseStyle]}
          />
          <View style={styles.heroLines}>
            <Animated.View style={[styles.pillLine, { backgroundColor: baseColor }, pulseStyle]} />
            <Animated.View style={[styles.titleLine, { backgroundColor: baseColor }, pulseStyle]} />
            <Animated.View style={[styles.subLine, { backgroundColor: baseColor }, pulseStyle]} />
            <Animated.View style={[styles.barLine, { backgroundColor: baseColor }, pulseStyle]} />
          </View>
        </View>
        <View style={styles.kpiRow}>
          <Animated.View
            style={[styles.kpiPlaceholder, { backgroundColor: baseColor }, pulseStyle]}
          />
          <Animated.View
            style={[styles.kpiPlaceholder, { backgroundColor: baseColor }, pulseStyle]}
          />
        </View>
      </View>

      {/* Week card skeleton */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
        <Animated.View style={[styles.weekHeader, { backgroundColor: baseColor }, pulseStyle]} />
        <View style={styles.weekDots}>
          {Array.from({ length: 7 }).map((_, idx) => (
            <Animated.View
              key={idx}
              style={[styles.dayDot, { backgroundColor: baseColor }, pulseStyle]}
            />
          ))}
        </View>
        <Animated.View style={[styles.detailBar, { backgroundColor: baseColor }, pulseStyle]} />
      </View>

      {/* Two Passport stage skeletons */}
      {[0, 1].map((idx) => (
        <View
          key={idx}
          style={[styles.passportCard, { backgroundColor: cardBg, borderColor: border }]}
        >
          <Animated.View
            style={[styles.statusCircle, { backgroundColor: baseColor }, pulseStyle]}
          />
          <View style={styles.passportLines}>
            <Animated.View style={[styles.titleLine, { backgroundColor: baseColor }, pulseStyle]} />
            <Animated.View style={[styles.subLine, { backgroundColor: baseColor }, pulseStyle]} />
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.card,
    borderWidth: 1,
    padding: SPACING.cardPadding,
    marginBottom: SPACING.cardGap,
    gap: 14,
  },
  heroTop: {
    flexDirection: "row",
    gap: 14,
    alignItems: "flex-start",
  },
  ringPlaceholder: {
    width: 92,
    height: 92,
    borderRadius: 46,
  },
  heroLines: {
    flex: 1,
    gap: 8,
    paddingTop: 2,
  },
  pillLine: {
    width: 72,
    height: 18,
    borderRadius: RADII.pill,
  },
  titleLine: {
    width: "78%",
    height: 16,
    borderRadius: 8,
  },
  subLine: {
    width: "58%",
    height: 12,
    borderRadius: 6,
  },
  barLine: {
    width: "100%",
    height: 6,
    borderRadius: RADII.pill,
    marginTop: 4,
  },
  kpiRow: {
    flexDirection: "row",
    gap: 10,
  },
  kpiPlaceholder: {
    flex: 1,
    height: 54,
    borderRadius: RADII.inner,
  },
  weekHeader: {
    width: "45%",
    height: 16,
    borderRadius: 8,
  },
  weekDots: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  dayDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  detailBar: {
    width: "100%",
    height: 36,
    borderRadius: RADII.inner,
  },
  passportCard: {
    borderRadius: RADII.card,
    borderWidth: 1,
    padding: SPACING.cardPadding,
    marginBottom: SPACING.cardGap,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  statusCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  passportLines: {
    flex: 1,
    gap: 8,
  },
});

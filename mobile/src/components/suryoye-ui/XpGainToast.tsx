import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Sparkles } from "lucide-react-native";
import { useAppStore } from "../../store/useAppStore";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";

const SPRING_CONFIG = { damping: 18, stiffness: 260 };
const HOLD_MS = 700;
const EXIT_MS = 320;
const REDUCED_MOTION_HOLD_MS = 700;

/**
 * Global non-blocking floating XP reward pill anchored below the top bar on the right.
 * Uses warm gold reward tokens (WCAG AA >= 4.5:1), accumulates rapid gains with a gentle
 * spring pulse, respects reduced motion, and stays hidden whenever LevelUpModal is open.
 */
export const XpGainToast: React.FC = () => {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const xpGainEvent = useAppStore((s) => s.xpGainEvent);
  const showLevelUpModal = useAppStore((s) => s.showLevelUpModal);
  const clearXpGain = useAppStore((s) => s.clearXpGain);

  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.72);
  const translateY = useSharedValue(10);

  const eventId = xpGainEvent?.id ?? null;
  const pulseSeq = xpGainEvent?.pulseSeq ?? null;

  useEffect(() => {
    if (eventId === null || pulseSeq === null || showLevelUpModal) {
      return;
    }

    cancelAnimation(opacity);
    cancelAnimation(scale);
    cancelAnimation(translateY);

    if (reducedMotion) {
      opacity.value = 1;
      scale.value = 1;
      translateY.value = 0;
      const timer = setTimeout(() => {
        clearXpGain(eventId, pulseSeq);
      }, REDUCED_MOTION_HOLD_MS);
      return () => {
        clearTimeout(timer);
        cancelAnimation(opacity);
        cancelAnimation(scale);
        cancelAnimation(translateY);
      };
    }

    const onExitFinished = (finished?: boolean) => {
      "worklet";
      if (finished) {
        runOnJS(clearXpGain)(eventId, pulseSeq);
      }
    };

    if (pulseSeq === 1) {
      scale.value = 0.72;
      scale.value = withSpring(1, SPRING_CONFIG);

      translateY.value = 10;
      translateY.value = withSequence(
        withTiming(0, { duration: 200, easing: Easing.out(Easing.cubic) }),
        withDelay(HOLD_MS, withTiming(-14, { duration: EXIT_MS, easing: Easing.in(Easing.cubic) }))
      );

      opacity.value = 0;
      opacity.value = withSequence(
        withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) }),
        withDelay(
          HOLD_MS,
          withTiming(0, { duration: EXIT_MS, easing: Easing.in(Easing.cubic) }, onExitFinished)
        )
      );
    } else {
      scale.value = withSequence(
        withTiming(1.14, { duration: 110, easing: Easing.out(Easing.quad) }),
        withSpring(1, SPRING_CONFIG)
      );

      translateY.value = withSequence(
        withTiming(0, { duration: 110, easing: Easing.out(Easing.cubic) }),
        withDelay(HOLD_MS, withTiming(-14, { duration: EXIT_MS, easing: Easing.in(Easing.cubic) }))
      );

      opacity.value = withSequence(
        withTiming(1, { duration: 80 }),
        withDelay(
          HOLD_MS,
          withTiming(0, { duration: EXIT_MS, easing: Easing.in(Easing.cubic) }, onExitFinished)
        )
      );
    }

    return () => {
      cancelAnimation(opacity);
      cancelAnimation(scale);
      cancelAnimation(translateY);
    };
  }, [eventId, pulseSeq, showLevelUpModal, reducedMotion, clearXpGain, opacity, scale, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  if (!xpGainEvent || showLevelUpModal) {
    return null;
  }

  return (
    <View
      testID="xp-gain-toast-overlay"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.overlay, { top: insets.top + 56 }]}
    >
      <Animated.View
        testID="xp-gain-toast-pill"
        style={[
          styles.pill,
          {
            backgroundColor: theme.gold,
            borderColor: theme.goldBorder,
          },
          animatedStyle,
        ]}
      >
        <Sparkles size={13} color={theme.onGold} strokeWidth={2.4} />
        <Text style={[styles.label, { color: theme.onGold }]}>+{xpGainEvent.amount} XP</Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    right: 16,
    zIndex: 900,
    alignItems: "flex-end",
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    shadowColor: "#000000",
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  label: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
});

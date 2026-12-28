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
import { useAppStore } from "@/store/useAppStore";
import { useSuryoyeTheme } from "@/theme/colors";
import { SURAYT_FONTS } from "@/theme/typography";

export type XpToastTier = "light" | "medium" | "combo";

export interface XpToastTierSpec {
  tier: XpToastTier;
  fontSize: number;
  iconSize: number;
  enterScale: number;
  pulsePeakScale: number;
  enterTranslateY: number;
  exitTranslateY: number;
  holdMs: number;
  spring: {
    damping: number;
    stiffness: number;
  };
}

const EXIT_MS = 320;

/**
 * Pure helper mapping an XP gain event to one of three calm intensity tiers.
 */
export function resolveXpToastTier(amount: number, pulseSeq: number): XpToastTierSpec {
  if (pulseSeq > 1 || amount > 10) {
    return {
      tier: "combo",
      fontSize: 18,
      iconSize: 16,
      enterScale: 0.78,
      pulsePeakScale: 1.15,
      enterTranslateY: pulseSeq > 1 ? 0 : 10,
      exitTranslateY: -20,
      holdMs: 800,
      spring: { damping: 16, stiffness: 280 },
    };
  }

  if (amount >= 6) {
    return {
      tier: "medium",
      fontSize: 17,
      iconSize: 15,
      enterScale: 0.78,
      pulsePeakScale: 1,
      enterTranslateY: 10,
      exitTranslateY: -18,
      holdMs: 720,
      spring: { damping: 18, stiffness: 260 },
    };
  }

  return {
    tier: "light",
    fontSize: 15,
    iconSize: 13,
    enterScale: 0.85,
    pulsePeakScale: 1,
    enterTranslateY: 8,
    exitTranslateY: -14,
    holdMs: 650,
    spring: { damping: 20, stiffness: 240 },
  };
}

/**
 * Global non-blocking containerless floating XP reward typography anchored below the top bar
 * on the right. Uses WCAG 2.1 AA goldText with a subtle background-colored halo, scales across
 * three calm intensity tiers, respects reduced motion, and stays hidden during LevelUpModal.
 */
export const XpGainToast: React.FC = () => {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const xpGainEvent = useAppStore((s) => s.xpGainEvent);
  const showLevelUpModal = useAppStore((s) => s.showLevelUpModal);
  const clearXpGain = useAppStore((s) => s.clearXpGain);

  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.85);
  const translateY = useSharedValue(8);

  const eventId = xpGainEvent?.id ?? null;
  const pulseSeq = xpGainEvent?.pulseSeq ?? null;
  const amount = xpGainEvent?.amount ?? null;

  useEffect(() => {
    if (eventId === null || pulseSeq === null || amount === null || showLevelUpModal) {
      return;
    }

    const spec = resolveXpToastTier(amount, pulseSeq);

    cancelAnimation(opacity);
    cancelAnimation(scale);
    cancelAnimation(translateY);

    if (reducedMotion) {
      opacity.value = 1;
      scale.value = 1;
      translateY.value = 0;
      const timer = setTimeout(() => {
        clearXpGain(eventId, pulseSeq);
      }, spec.holdMs);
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
      scale.value = spec.enterScale;
      scale.value = withSpring(1, spec.spring);

      translateY.value = spec.enterTranslateY;
      translateY.value = withSequence(
        withTiming(0, { duration: 200, easing: Easing.out(Easing.cubic) }),
        withDelay(
          spec.holdMs,
          withTiming(spec.exitTranslateY, { duration: EXIT_MS, easing: Easing.in(Easing.cubic) })
        )
      );

      opacity.value = 0;
      opacity.value = withSequence(
        withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) }),
        withDelay(
          spec.holdMs,
          withTiming(0, { duration: EXIT_MS, easing: Easing.in(Easing.cubic) }, onExitFinished)
        )
      );
    } else {
      scale.value = withSequence(
        withTiming(spec.pulsePeakScale, { duration: 110, easing: Easing.out(Easing.quad) }),
        withSpring(1, spec.spring)
      );

      translateY.value = withSequence(
        withTiming(0, { duration: 110, easing: Easing.out(Easing.cubic) }),
        withDelay(
          spec.holdMs,
          withTiming(spec.exitTranslateY, { duration: EXIT_MS, easing: Easing.in(Easing.cubic) })
        )
      );

      opacity.value = withSequence(
        withTiming(1, { duration: 80 }),
        withDelay(
          spec.holdMs,
          withTiming(0, { duration: EXIT_MS, easing: Easing.in(Easing.cubic) }, onExitFinished)
        )
      );
    }

    return () => {
      cancelAnimation(opacity);
      cancelAnimation(scale);
      cancelAnimation(translateY);
    };
  }, [
    eventId,
    pulseSeq,
    amount,
    showLevelUpModal,
    reducedMotion,
    clearXpGain,
    opacity,
    scale,
    translateY,
  ]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  if (!xpGainEvent || showLevelUpModal) {
    return null;
  }

  const tierSpec = resolveXpToastTier(xpGainEvent.amount, xpGainEvent.pulseSeq);

  return (
    <View
      testID="xp-gain-toast-overlay"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.overlay,
        {
          top: insets.top + 54,
          right: Math.max(insets.right + 12, 18),
        },
      ]}
    >
      <Animated.View testID="xp-gain-toast-content" style={[styles.content, animatedStyle]}>
        <Sparkles size={tierSpec.iconSize} color={theme.goldText} strokeWidth={2.4} />
        <Text
          style={[
            styles.label,
            {
              color: theme.goldText,
              fontSize: tierSpec.fontSize,
              textShadowColor: theme.background,
            },
          ]}
        >
          +{xpGainEvent.amount} XP
        </Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    zIndex: 900,
    alignItems: "flex-end",
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  label: {
    fontFamily: SURAYT_FONTS.latinBold,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
});

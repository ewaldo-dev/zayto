import React, { useEffect, useMemo } from "react";
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";
import { LevelBadge, SuryoyeButton } from "@suryoye-ui";
import { triggerImpactHaptic, triggerNotificationHaptic } from "@/core/utils/hapticsUtils";
import { useAppStore } from "@/store/useAppStore";
import { SURYOYE_PALETTE, useSuryoyeTheme } from "@/theme/colors";
import { RADII } from "@/theme/tokens";
import { padSertoText, SURAYT_FONTS } from "@/theme/typography";

const CONFETTI_COLORS = [
  SURYOYE_PALETTE.light.gold,
  SURYOYE_PALETTE.light.goldBorder,
  SURYOYE_PALETTE.light.primary,
  SURYOYE_PALETTE.light.olive,
  SURYOYE_PALETTE.light.surfaceElevated,
  SURYOYE_PALETTE.light.terracotta,
];

const SUNBURST_POINTS: readonly string[] = Array.from({ length: 12 }, (_, idx) => {
  const angle = (idx * 30 * Math.PI) / 180;
  const a1 = angle - 0.08;
  const a2 = angle + 0.08;
  const x1 = 130 + Math.cos(a1) * 126;
  const y1 = 130 + Math.sin(a1) * 126;
  const x2 = 130 + Math.cos(a2) * 126;
  const y2 = 130 + Math.sin(a2) * 126;
  return `130,130 ${x1},${y1} ${x2},${y2}`;
});

interface ConfettiSeed {
  id: number;
  left: number;
  size: number;
  delay: number;
  duration: number;
  drift: number;
  color: string;
}

function buildConfettiSeeds(screenWidth: number): ConfettiSeed[] {
  return Array.from({ length: 18 }, (_, i) => ({
    id: i,
    left: ((i * 53 + 17) % 92) * (screenWidth / 100),
    size: 7 + (i % 4) * 3,
    delay: (i % 6) * 140,
    duration: 2100 + (i % 5) * 320,
    drift: (i % 2 === 0 ? 1 : -1) * (18 + (i % 4) * 12),
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  }));
}

const ConfettiPiece: React.FC<{
  seed: ConfettiSeed;
  screenHeight: number;
}> = ({ seed, screenHeight }) => {
  const y = useSharedValue(-40);
  const rot = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    y.value = -40;
    rot.value = 0;
    opacity.value = 0;

    opacity.value = withDelay(seed.delay, withTiming(1, { duration: 180 }));
    y.value = withDelay(
      seed.delay,
      withRepeat(
        withTiming(screenHeight + 40, {
          duration: seed.duration,
          easing: Easing.out(Easing.quad),
        }),
        -1,
        false
      )
    );
    rot.value = withDelay(
      seed.delay,
      withRepeat(withTiming(360, { duration: 1500, easing: Easing.linear }), -1, false)
    );

    return () => {
      cancelAnimation(y);
      cancelAnimation(rot);
      cancelAnimation(opacity);
    };
  }, [opacity, rot, screenHeight, seed.delay, seed.duration, y]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateY: y.value },
      { translateX: seed.drift * Math.sin((rot.value * Math.PI) / 180) },
      { rotate: `${rot.value}deg` },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          top: 0,
          left: seed.left,
          width: seed.size,
          height: seed.size * 1.5,
          borderRadius: 2,
          backgroundColor: seed.color,
        },
        animStyle,
      ]}
    />
  );
};

export const LevelUpModal: React.FC = () => {
  const pendingLevelUp = useAppStore((s) => s.pendingLevelUp);
  const showLevelUpModal = useAppStore((s) => s.showLevelUpModal);
  const dismissLevelUp = useAppStore((s) => s.dismissLevelUp);

  if (!showLevelUpModal || !pendingLevelUp) {
    return null;
  }

  return (
    <LevelUpModalContent
      toLevel={pendingLevelUp.toLevel}
      tier={pendingLevelUp.tier}
      dismissLevelUp={dismissLevelUp}
    />
  );
};

interface LevelUpModalContentProps {
  toLevel: number;
  tier: NonNullable<ReturnType<typeof useAppStore.getState>["pendingLevelUp"]>["tier"];
  dismissLevelUp: () => void;
}

/** Android's button bar is 48dp; the gesture bar stays well below this and adapts its own color. */
const BUTTON_NAVIGATION_MIN_INSET = 32;

/**
 * The app theme draws dark Android system buttons and a modal cannot change that from JS, so the
 * area behind them stays light on this dark screen. The buttons sit at a side in landscape.
 */
const NavigationBarStrip: React.FC = () => {
  const theme = useSuryoyeTheme();
  const { bottom, left, right } = useSafeAreaInsets();
  if (Platform.OS !== "android") return null;

  const placement =
    bottom > BUTTON_NAVIGATION_MIN_INSET
      ? { bottom: 0, left: 0, right: 0, height: bottom }
      : right > BUTTON_NAVIGATION_MIN_INSET
        ? { top: 0, bottom: 0, right: 0, width: right }
        : left > BUTTON_NAVIGATION_MIN_INSET
          ? { top: 0, bottom: 0, left: 0, width: left }
          : null;
  if (!placement) return null;

  return (
    <View
      testID="level-up-navigation-bar"
      pointerEvents="none"
      style={[styles.navigationBarStrip, placement, { backgroundColor: theme.onSolid }]}
    />
  );
};

const LevelUpModalBody: React.FC<LevelUpModalContentProps> = ({
  toLevel,
  tier,
  dismissLevelUp,
}) => {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const confettiSeeds = useMemo(() => buildConfettiSeeds(screenWidth), [screenWidth]);

  const badgeScale = useSharedValue(reducedMotion ? 1 : 0.2);
  const raysRotation = useSharedValue(0);
  const contentOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const contentTranslateY = useSharedValue(reducedMotion ? 0 : 24);

  useEffect(() => {
    // 3-step haptic celebration pattern
    triggerNotificationHaptic("success");
    const h1 = setTimeout(() => triggerImpactHaptic("medium"), 180);
    const h2 = setTimeout(() => triggerImpactHaptic("heavy"), 340);

    if (reducedMotion) {
      badgeScale.value = 1;
      contentOpacity.value = 1;
      contentTranslateY.value = 0;
      raysRotation.value = 0;
      return () => {
        clearTimeout(h1);
        clearTimeout(h2);
        cancelAnimation(badgeScale);
        cancelAnimation(raysRotation);
        cancelAnimation(contentOpacity);
        cancelAnimation(contentTranslateY);
      };
    }

    badgeScale.value = 0.2;
    contentOpacity.value = 0;
    contentTranslateY.value = 24;
    raysRotation.value = 0;

    badgeScale.value = withSequence(
      withSpring(1.12, { damping: 10, stiffness: 180 }),
      withSpring(1.0, { damping: 14, stiffness: 200 })
    );

    contentOpacity.value = withDelay(220, withTiming(1, { duration: 360 }));
    contentTranslateY.value = withDelay(220, withSpring(0, { damping: 16, stiffness: 160 }));

    raysRotation.value = withRepeat(
      withTiming(360, { duration: 14000, easing: Easing.linear }),
      -1,
      false
    );

    return () => {
      clearTimeout(h1);
      clearTimeout(h2);
      cancelAnimation(badgeScale);
      cancelAnimation(raysRotation);
      cancelAnimation(contentOpacity);
      cancelAnimation(contentTranslateY);
    };
  }, [badgeScale, contentOpacity, contentTranslateY, raysRotation, reducedMotion]);

  const badgeAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgeScale.value }],
  }));

  const raysAnimStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${raysRotation.value}deg` }],
  }));

  const textAnimStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentTranslateY.value }],
  }));

  return (
    <View
      testID="level-up-backdrop"
      style={[styles.backdrop, { backgroundColor: theme.celebrationBackdrop }]}
    >
      <NavigationBarStrip />

      {/* Falling confetti particles kept outside ScrollView */}
      {!reducedMotion && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {confettiSeeds.map((seed) => (
            <ConfettiPiece key={seed.id} seed={seed} screenHeight={screenHeight} />
          ))}
        </View>
      )}

      <ScrollView
        style={styles.scroll}
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top + 24, 32),
            paddingBottom: Math.max(insets.bottom + 24, 32),
            paddingLeft: Math.max(insets.left + 16, 28),
            paddingRight: Math.max(insets.right + 16, 28),
          },
        ]}
      >
        <View style={styles.centerContent}>
          {/* Rotating golden sunrays + emblem */}
          <View style={styles.emblemStage}>
            <Animated.View pointerEvents="none" style={[styles.raysWrap, raysAnimStyle]}>
              <Svg width={260} height={260} viewBox="0 0 260 260">
                {SUNBURST_POINTS.map((points, idx) => (
                  <Polygon key={idx} points={points} fill={tier.secondaryColor} opacity={0.18} />
                ))}
              </Svg>
            </Animated.View>

            <Animated.View style={badgeAnimStyle}>
              <LevelBadge tier={tier} size={132} />
            </Animated.View>
          </View>

          <Animated.View style={[styles.textBlock, textAnimStyle]}>
            <Text style={[styles.kicker, { color: tier.secondaryColor }]}>Nieuw level behaald</Text>
            <Text style={[styles.levelHeading, { color: theme.onSolid }]}>Level {toLevel}</Text>

            <Text style={[styles.sertoTitle, { color: theme.onSolid }]}>
              {padSertoText(tier.titleSuraytSerto)}
            </Text>
            <Text style={[styles.rankSub, { color: theme.onSolidMuted }]}>
              {tier.titleSuraytLat}
            </Text>
            <Text style={[styles.rankNl, { color: theme.onSolidMuted }]}>{tier.titleNl}</Text>

            <SuryoyeButton
              testID="level-up-continue-btn"
              label="Doorgaan"
              onPress={dismissLevelUp}
              haptic="selection"
              style={[
                styles.continueBtn,
                {
                  backgroundColor: tier.secondaryColor,
                  borderColor: tier.secondaryColor,
                },
              ]}
              labelStyle={[styles.continueText, { color: theme.onGold }]}
            />
          </Animated.View>
        </View>
      </ScrollView>
    </View>
  );
};

const LevelUpModalContent: React.FC<LevelUpModalContentProps> = (props) => (
  <Modal
    testID="level-up-modal"
    visible
    transparent
    animationType="fade"
    statusBarTranslucent
    navigationBarTranslucent
    onRequestClose={props.dismissLevelUp}
  >
    <StatusBar style="light" animated />
    <SafeAreaProvider>
      <LevelUpModalBody {...props} />
    </SafeAreaProvider>
  </Modal>
);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
  },
  navigationBarStrip: { position: "absolute" },
  scroll: {
    flex: 1,
    width: "100%",
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  centerContent: {
    width: "100%",
    maxWidth: 420,
    alignItems: "center",
  },
  emblemStage: {
    width: 260,
    height: 240,
    alignItems: "center",
    justifyContent: "center",
  },
  raysWrap: {
    position: "absolute",
    width: 260,
    height: 260,
    alignItems: "center",
    justifyContent: "center",
  },
  textBlock: {
    width: "100%",
    alignItems: "center",
    marginTop: 4,
  },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    letterSpacing: 2,
    textTransform: "uppercase",
    marginBottom: 6,
    textAlign: "center",
  },
  levelHeading: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 38,
    marginBottom: 10,
    textAlign: "center",
  },
  sertoTitle: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 32,
    lineHeight: 50,
    writingDirection: "rtl",
    includeFontPadding: true,
    paddingHorizontal: 10,
    textAlign: "center",
  },
  rankSub: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
    marginTop: 4,
    textAlign: "center",
  },
  rankNl: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    marginTop: 2,
    marginBottom: 34,
    textAlign: "center",
  },
  continueBtn: {
    width: "100%",
    paddingVertical: 16,
    borderRadius: RADII.inner,
  },
  continueText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
  },
});

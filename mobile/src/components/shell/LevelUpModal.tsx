import React, { useEffect } from "react";
import { Modal, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import Animated from "react-native-reanimated";
import { LevelUpEmblem, SuryoyeButton, useLevelUpMotion } from "@suryoye-ui";
import { triggerImpactHaptic, triggerNotificationHaptic } from "@/core/utils/hapticsUtils";
import { playCue } from "@/engine/feedbackSounds";
import { useAppStore } from "@/store/useAppStore";
import { useSuryoyeTheme } from "@/theme/colors";
import { padSertoText, SURAYT_FONTS } from "@/theme/typography";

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
  const { clock, backdropStyle, textStyle } = useLevelUpMotion();

  useEffect(() => playCue("level-up"), []);

  useEffect(() => {
    // 3-step haptic celebration pattern
    triggerNotificationHaptic("success");
    const h1 = setTimeout(() => triggerImpactHaptic("medium"), 260);
    const h2 = setTimeout(() => triggerImpactHaptic("heavy"), 540);
    return () => {
      clearTimeout(h1);
      clearTimeout(h2);
    };
  }, []);

  return (
    <Animated.View
      testID="level-up-backdrop"
      style={[styles.backdrop, { backgroundColor: theme.celebrationBackdrop }, backdropStyle]}
    >
      <NavigationBarStrip />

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
          <LevelUpEmblem tier={tier} clock={clock} />

          <Animated.View style={[styles.textBlock, textStyle]}>
            <Text style={[styles.kicker, { color: tier.secondaryColor }]}>Nieuw level behaald</Text>
            <Text style={[styles.levelHeading, { color: theme.onSolid }]}>Level {toLevel}</Text>

            <Text style={[styles.sertoTitle, { color: theme.onSolid }]}>
              {padSertoText(tier.titleSuraytSerto)}
            </Text>
            <Text style={[styles.rankSub, { color: theme.onSolidMuted }]}>
              {tier.titleSuraytLat}
            </Text>
            <Text style={[styles.rankNl, { color: theme.onSolidMuted }]}>{tier.titleNl}</Text>
          </Animated.View>

          <SuryoyeButton
            testID="level-up-continue-btn"
            label="Doorgaan"
            // Dark ink stays readable on every tier color.
            variant="saffron"
            onPress={dismissLevelUp}
            haptic="selection"
            style={[
              styles.continueBtn,
              {
                backgroundColor: tier.secondaryColor,
                borderColor: tier.secondaryColor,
              },
            ]}
          />
        </View>
      </ScrollView>
    </Animated.View>
  );
};

const LevelUpModalContent: React.FC<LevelUpModalContentProps> = (props) => (
  <Modal
    testID="level-up-modal"
    visible
    transparent
    animationType="none"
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
  },
});

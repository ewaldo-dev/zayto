import React, { useEffect } from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import Animated from "react-native-reanimated";
import { LevelUpEmblem, SuryoyeButton, useLevelUpMotion } from "@suryoye-ui";
import { triggerImpactHaptic, triggerNotificationHaptic } from "@/core/utils/hapticsUtils";
import { playCue } from "@/engine/feedbackSounds";
import { useAppStore } from "@/store/useAppStore";
import { useSuryoyeTheme } from "@/theme/colors";
import { padSertoText, SURAYT_FONTS } from "@/theme/typography";
import { NavigationBarStrip } from "./NavigationBarStrip";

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
      <NavigationBarStrip testID="level-up-navigation-bar" />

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
            <Text style={[styles.kicker, { color: tier.secondaryColor }]}>
              Nieuw niveau behaald
            </Text>
            <Text style={[styles.levelHeading, { color: theme.onSolid }]}>Niveau {toLevel}</Text>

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
            variant="saffron"
            onPress={dismissLevelUp}
            haptic="selection"
            style={styles.continueBtn}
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
  },
});

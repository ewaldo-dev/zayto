import React, { useEffect, useRef, useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { type SharedValue } from "react-native-reanimated";
import {
  OliveBranchGrowth,
  SuryoyeButton,
  useNumberRollStyle,
  useStreakGrowthMotion,
} from "@suryoye-ui";
import { NavigationBarStrip } from "@/components/shell/NavigationBarStrip";
import { useAppStore } from "@/store/useAppStore";
import { useSuryoyeTheme } from "@/theme/colors";
import { RADII, TABULAR_NUMS } from "@/theme/tokens";
import { SURAYT_FONTS } from "@/theme/typography";
import { dropStreakMoment, finishStreakMoment } from "../engine/streakMomentEngine";
import { useStreakMomentHaptics } from "../hooks/useStreakMomentHaptics";
import {
  buildStreakWeek,
  formatStreakCaptionNl,
  formatStreakHeadingNl,
  resolveNumberRoll,
  resolveStreakMessageNl,
  type StreakMoment,
  type StreakMomentKind,
} from "../model/streakMomentModel";
import { StreakWeekRow } from "./StreakWeekRow";

/** A second tap on the result may not close this screen before it was seen. */
const EARLY_TAP_MS = 300;
const LARGE_TEXT_SCALE = 1.3;
const NUMBER_HEIGHT = 76;
const NUMBER_MAX_SCALE = 1.2;

function resolveSceneHeight(width: number, height: number, fontScale: number): number {
  if (fontScale >= LARGE_TEXT_SCALE) return 120;
  if (width < 360) return 148;
  // Tall phones have room for a larger branch, as far as the width allows.
  return height < 720 ? 184 : Math.min(224, Math.round((width - 32) * 0.589));
}

/** Runs once when the learner leaves, not during the first moment on screen. */
function useLeaveStreakMoment(): () => void {
  const openedAtRef = useRef(Number.POSITIVE_INFINITY);
  useEffect(() => {
    openedAtRef.current = performance.now();
  }, []);
  return () => {
    if (performance.now() - openedAtRef.current >= EARLY_TAP_MS) finishStreakMoment();
  };
}

/** A tapped reminder or link opened another screen, so the waiting action is out of date. */
function useDropOnRouteChange(): void {
  const pathname = usePathname();
  const [openedOn] = useState(pathname);
  useEffect(() => {
    if (pathname !== openedOn) dropStreakMoment();
  }, [pathname, openedOn]);
}

interface StreakNumberProps {
  clock: SharedValue<number>;
  kind: StreakMomentKind;
  days: number;
}

/** The number of yesterday rolls away for the one of today. Both lines are always whole days. */
function StreakNumber({ clock, kind, days }: StreakNumberProps) {
  const theme = useSuryoyeTheme();
  const { fontScale } = useWindowDimensions();
  const { from, to } = resolveNumberRoll(kind, days);
  const lineHeight = NUMBER_HEIGHT * Math.min(fontScale, NUMBER_MAX_SCALE);
  const isRolling = from !== to;
  const leaving = useNumberRollStyle(clock, kind, { from: 0, to: -lineHeight });
  const coming = useNumberRollStyle(clock, kind, { from: isRolling ? lineHeight : 0, to: 0 });
  const text = { ...styles.number, color: theme.saffronText };

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.numberWindow, { height: lineHeight }]}
    >
      {isRolling ? (
        <Animated.Text
          maxFontSizeMultiplier={NUMBER_MAX_SCALE}
          style={[text, styles.leavingNumber, leaving]}
        >
          {from}
        </Animated.Text>
      ) : null}
      <Animated.Text
        testID="streak-moment-number"
        maxFontSizeMultiplier={NUMBER_MAX_SCALE}
        style={[text, coming]}
      >
        {to}
      </Animated.Text>
    </View>
  );
}

const StreakMomentBody: React.FC<{ moment: StreakMoment; onLeave: () => void }> = ({
  moment,
  onLeave,
}) => {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const { kind, currentStreak, isEarned } = moment;
  const motion = useStreakGrowthMotion(kind);
  useStreakMomentHaptics(motion.clock, kind);

  const hasBubble = fontScale < LARGE_TEXT_SCALE;
  const sceneHeight = resolveSceneHeight(width, height, fontScale);
  const sides = {
    paddingLeft: Math.max(insets.left, 16),
    paddingRight: Math.max(insets.right, 16),
  };
  const message = resolveStreakMessageNl(moment);
  const sentence = message ? (
    <Text
      testID="streak-moment-message"
      style={[styles.message, hasBubble && styles.bubbleMessage, { color: theme.textPrimary }]}
    >
      {message}
    </Text>
  ) : null;
  const bubbleColors = { backgroundColor: theme.surfaceElevated, borderColor: theme.borderStrong };

  return (
    <Animated.View
      testID="streak-moment-backdrop"
      style={[styles.backdrop, { backgroundColor: theme.background }, motion.backdropStyle]}
    >
      {theme.isDark ? <NavigationBarStrip testID="streak-moment-navigation-bar" /> : null}

      <ScrollView
        testID="streak-moment-scroll"
        style={styles.scroll}
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, sides, { paddingTop: insets.top + 8 }]}
      >
        {hasBubble && sentence ? (
          <Animated.View style={[styles.bubbleArea, motion.bubbleStyle]}>
            <View testID="streak-moment-bubble" style={[styles.bubble, bubbleColors]}>
              {sentence}
            </View>
            {/* Points at the olive, which stands right of the middle of the scene. */}
            <View
              style={[styles.tail, bubbleColors, { marginLeft: sceneHeight * 0.98 - TAIL_SIZE }]}
            />
          </Animated.View>
        ) : null}

        <OliveBranchGrowth
          clock={motion.clock}
          kind={kind}
          days={currentStreak}
          isEarned={isEarned}
          height={sceneHeight}
        />

        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel={formatStreakHeadingNl(currentStreak)}
          style={styles.heading}
        >
          <Animated.View style={[styles.numberPop, motion.numberStyle]}>
            <StreakNumber clock={motion.clock} kind={kind} days={currentStreak} />
          </Animated.View>
          <Text style={[styles.caption, { color: theme.textPrimary }]}>
            {formatStreakCaptionNl(currentStreak)}
          </Text>
        </View>
        {hasBubble ? null : sentence}

        <Animated.View style={[styles.week, motion.rowStyle]}>
          <StreakWeekRow
            days={buildStreakWeek(moment)}
            todayStyle={motion.todayStyle}
            checkStyle={motion.checkStyle}
          />
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, sides, { paddingBottom: insets.bottom + 16 }]}>
        <SuryoyeButton
          testID="streak-moment-continue-btn"
          label="Doorgaan"
          variant="growth"
          onPress={onLeave}
          style={styles.continueButton}
        />
      </View>
    </Animated.View>
  );
};

const StreakMomentContent: React.FC<{ moment: StreakMoment }> = ({ moment }) => {
  const theme = useSuryoyeTheme();
  const leave = useLeaveStreakMoment();
  useDropOnRouteChange();

  return (
    <Modal
      testID="streak-moment-modal"
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={leave}
    >
      <StatusBar style={theme.isDark ? "light" : "dark"} animated />
      <SafeAreaProvider>
        <StreakMomentBody moment={moment} onLeave={leave} />
      </SafeAreaProvider>
    </Modal>
  );
};

/** Shown between a practice result and the next screen, once a day (ADR-026). */
export const StreakMomentModal: React.FC = () => {
  const moment = useAppStore((s) => s.activeStreakMoment);
  return moment ? <StreakMomentContent moment={moment} /> : null;
};

const TAIL_SIZE = 14;

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  scroll: { flex: 1 },
  content: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingBottom: 16 },
  bubbleArea: { alignItems: "center", maxWidth: 340, paddingBottom: TAIL_SIZE / 2 + 3 },
  bubble: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderWidth: 1.5,
    borderRadius: RADII.surfaceCard,
  },
  /** A turned square over the lower edge, so its two outer borders continue the bubble. */
  tail: {
    width: TAIL_SIZE,
    height: TAIL_SIZE,
    marginTop: -TAIL_SIZE / 2 - 1,
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    borderBottomRightRadius: 3,
    transform: [{ rotate: "45deg" }],
  },
  message: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    textAlign: "center",
  },
  /** Android cuts off descenders when a fixed line height meets enlarged text. */
  bubbleMessage: { lineHeight: 21 },
  heading: { width: "100%", alignItems: "center", marginTop: 4 },
  /** Grows upwards, away from the caption. */
  numberPop: { transformOrigin: "bottom" },
  numberWindow: { overflow: "hidden", alignItems: "center", paddingHorizontal: 12 },
  number: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 72,
    lineHeight: NUMBER_HEIGHT,
    includeFontPadding: false,
    fontVariant: [...TABULAR_NUMS],
    textAlign: "center",
  },
  leavingNumber: { position: "absolute", left: 0, right: 0 },
  caption: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 20,
    lineHeight: 26,
    textAlign: "center",
  },
  week: { width: "100%", alignItems: "center", marginTop: 16 },
  footer: { paddingTop: 12, alignItems: "center" },
  continueButton: { width: "100%", maxWidth: 420, minHeight: 48 },
});

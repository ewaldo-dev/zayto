import React, { useEffect } from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { type SharedValue } from "react-native-reanimated";
import {
  BottomDock,
  OliveBranchGrowth,
  resolveBranchLayout,
  SuryoyeButton,
  useNumberRollStyle,
  useStreakGrowthMotion,
} from "@suryoye-ui";
import { NavigationBarStrip } from "@/components/shell/NavigationBarStrip";
import { useSuryoyeTheme } from "@/theme/colors";
import { RADII, TABULAR_NUMS } from "@/theme/tokens";
import { SURAYT_FONTS } from "@/theme/typography";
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

const LARGE_TEXT_SCALE = 1.3;
const NUMBER_MAX_SCALE = 1.2;

function resolveSceneHeight(width: number, height: number, fontScale: number): number {
  if (fontScale >= LARGE_TEXT_SCALE) return 120;
  if (width < 360) return 148;
  // Tall phones have room for a larger branch, as far as the width allows.
  return height < 720 ? 184 : Math.min(224, Math.round((width - 32) * 0.589));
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
  const size = fontScale < LARGE_TEXT_SCALE ? 88 : 72;
  const lineHeight = (size + 4) * Math.min(fontScale, NUMBER_MAX_SCALE);
  const isRolling = from !== to;
  const leaving = useNumberRollStyle(clock, kind, { from: 0, to: -lineHeight });
  const coming = useNumberRollStyle(clock, kind, { from: isRolling ? lineHeight : 0, to: 0 });
  const text = {
    ...styles.number,
    fontSize: size,
    lineHeight: size + 4,
    color: theme.saffronText,
  };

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

/** The streak after the first practice of the day, shown inside `CelebrationModal` (ADR-026). */
export const StreakMomentView: React.FC<{
  moment: StreakMoment;
  onShown: () => void;
  onLeave: () => void;
}> = ({ moment, onShown, onLeave }) => {
  const theme = useSuryoyeTheme();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const { kind, currentStreak, isEarned } = moment;
  const motion = useStreakGrowthMotion(kind);
  useStreakMomentHaptics(motion.clock, kind);
  useEffect(onShown, [onShown]);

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
      style={[
        styles.message,
        hasBubble ? styles.bubbleMessage : styles.plainMessage,
        { color: theme.textPrimary },
      ]}
    >
      {message}
    </Text>
  ) : null;
  const { headroom, mascotOffset } = resolveBranchLayout(currentStreak, sceneHeight);
  // The tail points at the olive, which stands right of the middle of the scene.
  const bubbleWidth = Math.min(BUBBLE_MAX_WIDTH, width - sides.paddingLeft - sides.paddingRight);
  // Centered with this left margin, its point stands just left of the middle of the olive.
  const tailLeft = 2 * mascotOffset - TAIL_SIZE;
  const bubbleMinWidth = Math.min(bubbleWidth, tailLeft + 2 * (TAIL_SIZE + RADII.surfaceCard));
  const bubbleArea = {
    width: bubbleWidth,
    transformOrigin: [(bubbleWidth + tailLeft) / 2, "100%", 0],
  };
  const bubbleColors = { backgroundColor: theme.surfaceElevated, borderColor: theme.borderStrong };

  return (
    <Animated.View
      testID="streak-moment-backdrop"
      style={[styles.backdrop, { backgroundColor: theme.background }, motion.backdropStyle]}
    >
      {theme.isDark ? <NavigationBarStrip testID="streak-moment-navigation-bar" /> : null}

      <ScrollView
        testID="streak-moment-scroll"
        // Outside the scrolling part, so nothing slides under the status bar.
        style={[styles.scroll, { marginTop: insets.top }]}
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, sides]}
      >
        {hasBubble && sentence ? (
          <Animated.View style={[styles.bubbleArea, bubbleArea, motion.bubbleStyle]}>
            <View
              testID="streak-moment-bubble"
              style={[styles.bubble, bubbleColors, { minWidth: bubbleMinWidth }]}
            >
              {sentence}
            </View>
            <View
              testID="streak-moment-bubble-tail"
              style={[styles.tail, bubbleColors, { marginLeft: tailLeft }]}
            />
          </Animated.View>
        ) : null}

        <View testID="streak-moment-scene" style={{ marginTop: -headroom }}>
          <OliveBranchGrowth
            clock={motion.clock}
            kind={kind}
            days={currentStreak}
            isEarned={isEarned}
            height={sceneHeight}
          />
        </View>

        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel={formatStreakHeadingNl(currentStreak)}
          style={styles.heading}
        >
          <Animated.View style={[styles.numberPop, motion.numberStyle]}>
            <StreakNumber clock={motion.clock} kind={kind} days={currentStreak} />
          </Animated.View>
          <Text
            style={[
              styles.caption,
              hasBubble ? styles.fixedCaption : styles.largeTextCaption,
              { color: theme.textPrimary },
            ]}
          >
            {formatStreakCaptionNl(currentStreak)}
          </Text>
        </View>
        <Animated.View style={[styles.week, motion.rowStyle]}>
          <StreakWeekRow
            days={buildStreakWeek(moment)}
            clock={motion.clock}
            kind={kind}
            todayStyle={motion.todayStyle}
            checkStyle={motion.checkStyle}
          />
        </Animated.View>
        {hasBubble ? null : sentence}
      </ScrollView>

      <BottomDock testID="streak-moment-footer" bottomInset={insets.bottom}>
        {/* Inside the dock, so its line and color still run from edge to edge in landscape. */}
        <View
          testID="streak-moment-footer-sides"
          style={{ paddingLeft: insets.left, paddingRight: insets.right }}
        >
          <SuryoyeButton
            testID="streak-moment-continue-btn"
            label="Doorgaan"
            variant="growth"
            onPress={onLeave}
          />
        </View>
      </BottomDock>
    </Animated.View>
  );
};

const TAIL_SIZE = 14;
const BUBBLE_MAX_WIDTH = 340;

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 8,
    paddingBottom: 16,
  },
  /** Above the scene: leaves fly behind the text. */
  bubbleArea: { zIndex: 1, alignItems: "center", paddingBottom: TAIL_SIZE / 2 + 3 },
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
  message: { fontSize: 15, textAlign: "center" },
  /** Android cuts off descenders when a fixed line height meets enlarged text. */
  bubbleMessage: { fontFamily: SURAYT_FONTS.latinBold, lineHeight: 21 },
  plainMessage: { fontFamily: SURAYT_FONTS.latinRegular, marginTop: 12 },
  fixedCaption: { fontSize: 20, lineHeight: 26 },
  /** Small enough for one line at 320dp, so the whole week row stays above the button. */
  largeTextCaption: { fontSize: 18 },
  heading: { width: "100%", alignItems: "center", marginTop: 4 },
  /** Grows upwards, away from the caption. */
  numberPop: { transformOrigin: "bottom" },
  numberWindow: { overflow: "hidden", alignItems: "center", paddingHorizontal: 12 },
  number: {
    fontFamily: SURAYT_FONTS.latinBold,
    includeFontPadding: false,
    fontVariant: [...TABULAR_NUMS],
    textAlign: "center",
  },
  leavingNumber: { position: "absolute", left: 0, right: 0 },
  caption: {
    fontFamily: SURAYT_FONTS.latinBold,
    textAlign: "center",
  },
  week: { width: "100%", alignItems: "center", marginTop: 16 },
});

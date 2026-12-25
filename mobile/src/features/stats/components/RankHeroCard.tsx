import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { BookCheck, Flame, Target } from "lucide-react-native";
import { LevelBadge } from "../../../components/suryoye-ui/LevelBadge";
import { LevelProgress } from "../../../engine/levels";
import { useReducedMotionPreference } from "../../../hooks/useReducedMotionPreference";
import { useSuryoyeTheme } from "../../../theme/colors";
import { CARD_SHADOW, LETTER_SPACING, RADII, SPACING, TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";
import { formatRankTitle, PhaseAwareLearnedKpi } from "../model/statsModel";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface RankHeroCardProps {
  levelProgress: LevelProgress;
  todayXp: number;
  dailyGoalXp: number;
  currentStreak: number;
  longestStreak: number;
  learnedKpi: PhaseAwareLearnedKpi;
}

const RING_SIZE = 92;
const CENTER = RING_SIZE / 2;
const OUTER_R = 42;
const INNER_R = 34;
const OUTER_CIRCUMFERENCE = 2 * Math.PI * OUTER_R;
const INNER_CIRCUMFERENCE = 2 * Math.PI * INNER_R;
const MOUNT_DURATION_MS = 450;

export const RankHeroCard: React.FC<RankHeroCardProps> = ({
  levelProgress,
  todayXp,
  dailyGoalXp,
  currentStreak,
  longestStreak,
  learnedKpi,
}) => {
  const theme = useSuryoyeTheme();
  const reduceMotion = useReducedMotionPreference();
  const safeGoal = Math.max(1, dailyGoalXp);
  const dailyRatio = Math.max(0, Math.min(1, todayXp / safeGoal));
  const levelRatio = Math.max(0, Math.min(1, levelProgress.progressPercent / 100));
  const dailyPct = Math.round(dailyRatio * 100);
  const dailyGoalReached = todayXp >= safeGoal;

  const animLevel = useSharedValue(reduceMotion ? levelRatio : 0);
  const animDaily = useSharedValue(reduceMotion ? dailyRatio : 0);

  useEffect(() => {
    if (reduceMotion) {
      animLevel.value = levelRatio;
      animDaily.value = dailyRatio;
      return;
    }
    const timing = {
      duration: MOUNT_DURATION_MS,
      easing: Easing.out(Easing.cubic),
    };
    animLevel.value = withTiming(levelRatio, timing);
    animDaily.value = withTiming(dailyRatio, timing);
  }, [animDaily, animLevel, dailyRatio, levelRatio, reduceMotion]);

  const outerAnimatedProps = useAnimatedProps(() => ({
    strokeDashoffset: OUTER_CIRCUMFERENCE * (1 - animLevel.value),
  }));

  const innerAnimatedProps = useAnimatedProps(() => ({
    strokeDashoffset: INNER_CIRCUMFERENCE * (1 - animDaily.value),
  }));

  const dailyBarFillStyle = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.min(100, animDaily.value * 100))}%`,
  }));

  const streakValue = currentStreak === 1 ? "1 dag" : `${currentStreak} dagen`;
  const streakCaption = longestStreak > currentStreak ? `Reeks (max ${longestStreak}d)` : "Reeks";

  return (
    <View
      style={[
        styles.card,
        CARD_SHADOW,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.ringWrap}>
          <Svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
            {/* Outer ring: XP toward next level */}
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={OUTER_R}
              stroke={theme.surface}
              strokeWidth={4.5}
              fill="none"
            />
            {levelRatio > 0 && (
              <AnimatedCircle
                cx={CENTER}
                cy={CENTER}
                r={OUTER_R}
                stroke={theme.olive}
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeDasharray={`${OUTER_CIRCUMFERENCE} ${OUTER_CIRCUMFERENCE}`}
                animatedProps={outerAnimatedProps}
                rotation={-90}
                origin={`${CENTER}, ${CENTER}`}
                fill="none"
              />
            )}

            {/* Inner ring: today's XP goal */}
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={INNER_R}
              stroke={theme.surface}
              strokeWidth={3.5}
              fill="none"
            />
            {dailyRatio > 0 && (
              <AnimatedCircle
                cx={CENTER}
                cy={CENTER}
                r={INNER_R}
                stroke={dailyGoalReached ? theme.primary : theme.saffronIndicator}
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeDasharray={`${INNER_CIRCUMFERENCE} ${INNER_CIRCUMFERENCE}`}
                animatedProps={innerAnimatedProps}
                rotation={-90}
                origin={`${CENTER}, ${CENTER}`}
                fill="none"
              />
            )}
          </Svg>
          <View style={styles.badgeCenter}>
            <LevelBadge tier={levelProgress.tier} size={52} />
          </View>
        </View>

        <View style={styles.infoCol}>
          <View style={[styles.levelPill, { backgroundColor: theme.oliveSoft }]}>
            <Text style={[styles.levelPillText, { color: theme.oliveText }]}>
              Niveau {levelProgress.level}
            </Text>
          </View>

          <Text style={[styles.rankTitle, { color: theme.textPrimary }]}>
            {formatRankTitle(levelProgress.tier)}
          </Text>

          <Text style={[styles.xpPrimary, { color: theme.textSecondary }]}>
            Nog {levelProgress.xpRemaining} XP tot niveau {levelProgress.level + 1}
          </Text>

          <View style={styles.dailyBlock}>
            <View style={styles.dailyRow}>
              <Target
                size={13}
                color={dailyGoalReached ? theme.primaryText : theme.saffronText}
                style={styles.dailyIcon}
              />
              <Text style={[styles.dailyText, { color: theme.textSecondary }]}>
                Vandaag: {todayXp}/{dailyGoalXp} XP{dailyGoalReached ? " (doel behaald)" : ""}
              </Text>
            </View>
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel="Voortgang dagdoel"
              accessibilityValue={{ min: 0, max: 100, now: dailyPct }}
              style={[styles.dailyTrack, { backgroundColor: theme.border }]}
            >
              <Animated.View
                style={[
                  styles.dailyFill,
                  {
                    backgroundColor: dailyGoalReached ? theme.primary : theme.saffronIndicator,
                  },
                  dailyBarFillStyle,
                ]}
              />
            </View>
          </View>
        </View>
      </View>

      <View style={[styles.statsFooter, { borderTopColor: theme.border }]}>
        <View style={[styles.kpiTile, { backgroundColor: theme.surface }]}>
          <View style={styles.kpiValueRow}>
            <Flame size={16} color={theme.saffronText} style={styles.kpiIcon} />
            <Text style={[styles.kpiValue, { color: theme.textPrimary }]}>{streakValue}</Text>
          </View>
          <Text style={[styles.kpiLabel, { color: theme.textSecondary }]}>{streakCaption}</Text>
        </View>

        <View style={[styles.kpiTile, { backgroundColor: theme.surface }]}>
          <View style={styles.kpiValueRow}>
            <BookCheck size={16} color={theme.oliveText} style={styles.kpiIcon} />
            <Text style={[styles.kpiValue, { color: theme.textPrimary }]}>
              {learnedKpi.valueLabel}
            </Text>
          </View>
          <Text style={[styles.kpiLabel, { color: theme.textSecondary }]}>
            {learnedKpi.captionNl}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.card,
    borderWidth: 1,
    padding: SPACING.cardPadding,
    marginBottom: SPACING.cardGap,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 2,
    flexShrink: 0,
  },
  badgeCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  rankTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
    lineHeight: 21,
    flexShrink: 1,
  },
  levelPill: {
    alignSelf: "flex-start",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    flexShrink: 0,
  },
  levelPillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: LETTER_SPACING.badge,
    fontVariant: [...TABULAR_NUMS],
  },
  xpPrimary: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
    fontVariant: [...TABULAR_NUMS],
  },
  dailyBlock: {
    gap: 6,
    marginTop: 1,
  },
  dailyRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 5,
  },
  dailyIcon: {
    marginTop: 2,
    flexShrink: 0,
  },
  dailyText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    fontVariant: [...TABULAR_NUMS],
  },
  dailyTrack: {
    height: 4,
    borderRadius: RADII.pill,
    overflow: "hidden",
    width: "100%",
  },
  dailyFill: {
    height: "100%",
    borderRadius: RADII.pill,
  },
  statsFooter: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "stretch",
    gap: 10,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  kpiTile: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 132,
    minWidth: 0,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: RADII.inner,
    gap: 2,
    justifyContent: "center",
  },
  kpiValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  kpiIcon: {
    flexShrink: 0,
  },
  kpiValue: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 17,
    lineHeight: 22,
    flexShrink: 1,
    minWidth: 0,
    fontVariant: [...TABULAR_NUMS],
  },
  kpiLabel: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 16,
    flexShrink: 1,
    minWidth: 0,
  },
});

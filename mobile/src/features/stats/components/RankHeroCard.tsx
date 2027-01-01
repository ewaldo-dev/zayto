import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { BookCheck, Target } from "lucide-react-native";
import {
  clampProgressPct,
  LevelBadge,
  Pill,
  SmoothProgressBar,
  StreakTwigIcon,
  SurfaceCard,
} from "@suryoye-ui";
import { formatDayCountNl, formatStartTodayNl } from "../../../core/progress/dayStatusModel";
import { formatDailyGoalProgressNl } from "../../../core/progress/goalGradientModel";
import { LevelProgress } from "../../../engine/levels";
import { useSuryoyeTheme } from "../../../theme/colors";
import { RADII, SPACING, TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";
import { formatRankTitle, PhaseAwareLearnedKpi } from "../model/statsModel";
import { RestDayRow } from "./RestDayRow";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface RankHeroCardProps {
  levelProgress: LevelProgress;
  todayXp: number;
  dailyGoalXp: number;
  currentStreak: number;
  longestStreak: number;
  practicedToday: boolean;
  restDays: number;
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
  practicedToday,
  restDays,
  learnedKpi,
}) => {
  const theme = useSuryoyeTheme();
  const reduceMotion = Boolean(useReducedMotion());
  const daily = formatDailyGoalProgressNl(todayXp, dailyGoalXp);
  const dailyRatio = daily.pct / 100;
  const levelRatio = clampProgressPct(levelProgress.progressPercent) / 100;
  const dailyGoalReached = daily.reached;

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

  const isTodayOpen = todayXp === 0 && !practicedToday;
  const streakCaption =
    longestStreak > currentStreak ? `Reeks, langste ${formatDayCountNl(longestStreak)}` : "Reeks";

  return (
    <SurfaceCard tone="elevated" padding="md" style={styles.card}>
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
                stroke={theme.oliveIndicator}
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeDasharray={`${OUTER_CIRCUMFERENCE} ${OUTER_CIRCUMFERENCE}`}
                animatedProps={outerAnimatedProps}
                transform={`rotate(-90 ${CENTER} ${CENTER})`}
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
                stroke={dailyGoalReached ? theme.oliveIndicator : theme.saffronIndicator}
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeDasharray={`${INNER_CIRCUMFERENCE} ${INNER_CIRCUMFERENCE}`}
                animatedProps={innerAnimatedProps}
                transform={`rotate(-90 ${CENTER} ${CENTER})`}
                fill="none"
              />
            )}
          </Svg>
          <View style={styles.badgeCenter}>
            <LevelBadge tier={levelProgress.tier} size={52} />
          </View>
        </View>

        <View style={styles.infoCol}>
          <Pill
            size="sm"
            tone="olive"
            label={`Niveau ${levelProgress.level}`}
            style={styles.levelBadgeLayout}
          />

          <Text style={[styles.rankTitle, { color: theme.textPrimary }]}>
            {formatRankTitle(levelProgress.tier)}
          </Text>

          <Text style={[styles.xpPrimary, { color: theme.textSecondary }]}>
            Nog {levelProgress.xpRemaining} XP tot niveau {levelProgress.level + 1}
          </Text>

          {isTodayOpen ? (
            <View style={styles.dailyRow}>
              <View style={styles.dailyIcon}>
                <StreakTwigIcon size={13} isActive={false} />
              </View>
              <Text style={[styles.dailyText, { color: theme.textSecondary }]}>
                {formatStartTodayNl(currentStreak)}
              </Text>
            </View>
          ) : (
            <View style={styles.dailyBlock}>
              <View style={styles.dailyRow}>
                <Target
                  size={13}
                  color={dailyGoalReached ? theme.oliveText : theme.saffronText}
                  style={styles.dailyIcon}
                />
                <Text style={[styles.dailyText, { color: theme.textSecondary }]}>
                  {daily.inlineStatusNl}
                </Text>
              </View>
              <SmoothProgressBar
                fullWidth
                accessibilityLabel="Dagdoel"
                progressPct={daily.pct}
                trackColor={dailyGoalReached ? theme.borderStrong : theme.surface}
                fillColor={dailyGoalReached ? theme.oliveIndicator : theme.saffronIndicator}
                height={4}
              />
            </View>
          )}
        </View>
      </View>

      <View style={[styles.statsFooter, { borderTopColor: theme.border }]}>
        <View style={[styles.kpiTile, { backgroundColor: theme.surface }]}>
          <View style={styles.kpiValueRow}>
            <View style={styles.kpiIcon}>
              <StreakTwigIcon size={16} isActive={practicedToday} />
            </View>
            <Text style={[styles.kpiValue, { color: theme.textPrimary }]}>
              {formatDayCountNl(currentStreak)}
            </Text>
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

      <RestDayRow restDays={restDays} currentStreak={currentStreak} />
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  card: {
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
  levelBadgeLayout: {
    alignSelf: "flex-start",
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

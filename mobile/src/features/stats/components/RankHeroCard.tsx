import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { BookCheck, Flame, Target } from "lucide-react-native";
import { LevelBadge } from "../../../components/suryoye-ui/LevelBadge";
import { LevelProgress } from "../../../engine/levels";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { formatRankTitle, PhaseAwareLearnedKpi } from "../model/statsModel";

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

export const RankHeroCard: React.FC<RankHeroCardProps> = ({
  levelProgress,
  todayXp,
  dailyGoalXp,
  currentStreak,
  longestStreak,
  learnedKpi,
}) => {
  const theme = useSuryoyeTheme();
  const safeGoal = Math.max(1, dailyGoalXp);
  const dailyPct = Math.min(1, todayXp / safeGoal);
  const levelPct = Math.min(1, levelProgress.progressPercent / 100);
  const dailyGoalReached = todayXp >= safeGoal;

  const outerDashOffset = OUTER_CIRCUMFERENCE * (1 - levelPct);
  const innerDashOffset = INNER_CIRCUMFERENCE * (1 - dailyPct);

  const streakLabel =
    longestStreak > currentStreak
      ? `${currentStreak}d (max ${longestStreak}d)`
      : `${currentStreak}d reeks`;

  return (
    <View
      style={[styles.card, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]}
    >
      <View style={styles.topRow}>
        <View style={styles.ringWrap}>
          <Svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
            {/* Outer annual ring: XP toward next level */}
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={OUTER_R}
              stroke={theme.surface}
              strokeWidth={4.5}
              fill="none"
            />
            {levelPct > 0 && (
              <Circle
                cx={CENTER}
                cy={CENTER}
                r={OUTER_R}
                stroke={theme.olive}
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeDasharray={`${OUTER_CIRCUMFERENCE} ${OUTER_CIRCUMFERENCE}`}
                strokeDashoffset={outerDashOffset}
                rotation={-90}
                origin={`${CENTER}, ${CENTER}`}
                fill="none"
              />
            )}

            {/* Inner annual ring: today's XP goal */}
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={INNER_R}
              stroke={theme.surface}
              strokeWidth={3.5}
              fill="none"
            />
            {dailyPct > 0 && (
              <Circle
                cx={CENTER}
                cy={CENTER}
                r={INNER_R}
                stroke={dailyGoalReached ? theme.primary : theme.saffronIndicator}
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeDasharray={`${INNER_CIRCUMFERENCE} ${INNER_CIRCUMFERENCE}`}
                strokeDashoffset={innerDashOffset}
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
        </View>
      </View>

      <View style={[styles.statsFooter, { borderTopColor: theme.border }]}>
        <View style={[styles.statPill, { backgroundColor: theme.surface }]}>
          <Flame size={15} color={theme.saffronText} style={styles.statPillIcon} />
          <Text style={[styles.statPillValue, { color: theme.textPrimary }]}>{streakLabel}</Text>
        </View>

        <View style={[styles.statPill, { backgroundColor: theme.surface }]}>
          <BookCheck size={15} color={theme.oliveText} style={styles.statPillIcon} />
          <Text style={[styles.statPillValue, { color: theme.textPrimary }]}>
            {learnedKpi.shortLabelNl}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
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
    borderRadius: 999,
    flexShrink: 0,
  },
  levelPillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  xpPrimary: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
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
  },
  statsFooter: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "stretch",
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  statPill: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 132,
    minWidth: 0,
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  statPillIcon: {
    flexShrink: 0,
  },
  statPillValue: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 16,
    flexShrink: 1,
    minWidth: 0,
    textAlign: "left",
  },
});

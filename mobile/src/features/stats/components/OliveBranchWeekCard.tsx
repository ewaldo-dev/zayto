import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";
import { ChevronRight } from "lucide-react-native";
import { formatInactiveDayNl } from "../../../core/progress/dayStatusModel";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { PressableScale } from "@suryoye-ui";
import { HeatmapDayCell } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { CARD_SHADOW, RADII, SPACING, TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";
import {
  formatStudyMinutes,
  getFullDayLabelNl,
  getShortDayLabelNl,
  WeekActivitySummary,
} from "../model/statsModel";

interface OliveBranchWeekCardProps {
  cells: readonly HeatmapDayCell[];
  summary: WeekActivitySummary;
  /** Missed days that a rest day covered in the current streak. */
  coveredDates: readonly string[];
  onStartLesson?: () => void;
}

const NODE_SIZE = 40;
const NODE_SLOT_HEIGHT = 44;

interface OliveNodeSvgProps {
  intensity: 0 | 1 | 2 | 3 | 4;
  isSelected: boolean;
  isToday: boolean;
  isCovered: boolean;
}

const OliveNodeSvg: React.FC<OliveNodeSvgProps> = ({
  intensity,
  isSelected,
  isToday,
  isCovered,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <Svg width={NODE_SIZE} height={NODE_SIZE} viewBox="0 0 40 40">
      {/* Subtle selection ring */}
      {isSelected && (
        <Circle
          cx={20}
          cy={20}
          r={18}
          fill={theme.surface}
          stroke={isToday ? theme.primary : theme.olive}
          strokeWidth={1.6}
        />
      )}

      {/* Intensity 0: Dormant bud */}
      {intensity === 0 && (
        <Circle
          cx={20}
          cy={22}
          r={4}
          fill={isCovered ? theme.oliveIndicator : theme.surfaceElevated}
          stroke={isCovered ? theme.oliveIndicator : theme.archStroke}
          strokeWidth={1.5}
        />
      )}

      {/* Intensity 1: Young sprout */}
      {intensity === 1 && (
        <>
          <Path d="M20 22 L20 14" stroke={theme.olive} strokeWidth={1.8} strokeLinecap="round" />
          <Ellipse
            cx={23}
            cy={13}
            rx={4.5}
            ry={2.6}
            transform="rotate(-28 23 13)"
            fill={theme.saffronIndicator}
          />
        </>
      )}

      {/* Intensity 2: Single olive leaf */}
      {intensity === 2 && (
        <>
          <Path d="M20 22 L20 12" stroke={theme.olive} strokeWidth={1.8} strokeLinecap="round" />
          <Path
            d="M20 18 C14 13, 14 7, 20 5 C26 7, 26 13, 20 18 Z"
            fill={theme.olive}
            opacity={0.85}
          />
        </>
      )}

      {/* Intensity 3: Full twin olive leaves */}
      {intensity === 3 && (
        <>
          <Path d="M20 22 L20 11" stroke={theme.olive} strokeWidth={1.8} strokeLinecap="round" />
          <Path d="M20 19 C11 17, 9 11, 13 7 C18 9, 20 14, 20 19 Z" fill={theme.olive} />
          <Path d="M20 19 C29 17, 31 11, 27 7 C22 9, 20 14, 20 19 Z" fill={theme.olive} />
        </>
      )}

      {/* Intensity 4: Full leaves + crimson/gold olive fruit */}
      {intensity === 4 && (
        <>
          <Path d="M20 22 L20 10" stroke={theme.olive} strokeWidth={2} strokeLinecap="round" />
          <Path d="M20 19 C10 17, 8 11, 12 7 C17 9, 20 14, 20 19 Z" fill={theme.olive} />
          <Path d="M20 19 C30 17, 32 11, 28 7 C23 9, 20 14, 20 19 Z" fill={theme.olive} />
          <Ellipse cx={20} cy={13} rx={4.2} ry={5.4} fill={theme.primary} />
          <Circle cx={18.7} cy={11.2} r={1.2} fill={theme.gold} />
        </>
      )}
    </Svg>
  );
};

export const OliveBranchWeekCard: React.FC<OliveBranchWeekCardProps> = ({
  cells,
  summary,
  coveredDates,
  onStartLesson,
}) => {
  const theme = useSuryoyeTheme();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const effectiveSelectedIndex =
    selectedIndex !== null && selectedIndex < cells.length
      ? selectedIndex
      : summary.defaultSelectedIndex;
  const selectedCell = cells[effectiveSelectedIndex] ?? null;

  const headerMeta =
    summary.totalXp > 0
      ? `${summary.totalXp} XP (${formatStudyMinutes(summary.totalStudySeconds)})`
      : `${summary.activeDays}/7 dagen`;

  const selectedDayTitle = selectedCell ? getFullDayLabelNl(selectedCell.dateIso) : "";
  const selectedIsToday = effectiveSelectedIndex === cells.length - 1;
  const isEmptyWeek = summary.activeDays === 0;

  return (
    <View
      style={[
        styles.card,
        CARD_SHADOW,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
      ]}
    >
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>Deze week</Text>
        <Text style={[styles.cardMeta, { color: theme.oliveText }]}>{headerMeta}</Text>
      </View>

      <View style={styles.branchContainer}>
        {/* Continuous flowing olive branch behind all 7 day nodes */}
        <View style={styles.branchStemLayer} pointerEvents="none">
          <Svg width="100%" height={NODE_SIZE} viewBox="0 0 320 40" preserveAspectRatio="none">
            <Path
              d="M14 23 C80 20, 140 26, 200 22 C250 19, 285 24, 306 22"
              stroke={theme.archStroke}
              strokeWidth={2}
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
        </View>

        <View style={styles.branchRow}>
          {cells.map((cell, idx) => {
            const isToday = idx === cells.length - 1;
            const isCovered = coveredDates.includes(cell.dateIso);
            const dayStatusNl =
              cell.intensity > 0
                ? `${cell.xpEarned} XP`
                : formatInactiveDayNl({ isCovered, isToday, studySeconds: cell.studySeconds });
            const isSelected = !isEmptyWeek && idx === effectiveSelectedIndex;
            return (
              <PressableScale
                key={cell.dateIso}
                disabled={isEmptyWeek}
                showPressTint={!isEmptyWeek}
                hitSlop={{ top: 8, bottom: 8, left: 0, right: 0 }}
                onPress={() => {
                  triggerSelectionHaptic();
                  setSelectedIndex(idx);
                }}
                activeScale={0.94}
                accessibilityRole={isEmptyWeek ? "none" : "button"}
                accessibilityState={isEmptyWeek ? { disabled: true } : { selected: isSelected }}
                accessibilityLabel={`${getFullDayLabelNl(cell.dateIso)}, ${dayStatusNl}`}
                style={styles.dayCol}
              >
                <View style={styles.nodeSlot}>
                  <OliveNodeSvg
                    intensity={cell.intensity}
                    isSelected={isSelected}
                    isToday={isToday}
                    isCovered={isCovered}
                  />
                </View>
                <Text
                  style={[
                    styles.dayLabel,
                    {
                      color: isSelected
                        ? theme.primaryText
                        : isToday
                          ? theme.textPrimary
                          : theme.textMuted,
                      fontFamily:
                        isSelected || isToday ? SURAYT_FONTS.latinBold : SURAYT_FONTS.latinRegular,
                    },
                  ]}
                >
                  {getShortDayLabelNl(cell.dateIso)}
                </Text>
                <View style={styles.pointerSlot}>
                  {isSelected && (
                    <View style={[styles.pointerTriangle, { borderBottomColor: theme.surface }]} />
                  )}
                </View>
              </PressableScale>
            );
          })}
        </View>
      </View>

      {isEmptyWeek ? (
        <View style={[styles.detailBar, { backgroundColor: theme.surface }]}>
          <Text style={[styles.emptyMessage, { color: theme.textSecondary }]}>
            Plant je eerste olijfblaadje vandaag
          </Text>
          {onStartLesson ? (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                onStartLesson();
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Start les"
              style={styles.startLessonLink}
            >
              <Text style={[styles.startLessonText, { color: theme.primaryText }]}>Start les</Text>
              <ChevronRight size={14} color={theme.primaryText} />
            </Pressable>
          ) : null}
        </View>
      ) : (
        selectedCell && (
          <View style={[styles.detailBar, { backgroundColor: theme.surface }]}>
            <Text style={[styles.detailDay, { color: theme.textPrimary }]}>
              {selectedIsToday ? `${selectedDayTitle} (vandaag)` : selectedDayTitle}
            </Text>
            {selectedCell.intensity > 0 ? (
              <Text style={[styles.detailStats, { color: theme.textSecondary }]}>
                {selectedCell.xpEarned} XP, {formatStudyMinutes(selectedCell.studySeconds)}
              </Text>
            ) : (
              <Text style={[styles.detailStats, { color: theme.textSecondary }]}>
                {formatInactiveDayNl({
                  isCovered: coveredDates.includes(selectedCell.dateIso),
                  isToday: selectedIsToday,
                  studySeconds: selectedCell.studySeconds,
                })}
              </Text>
            )}
          </View>
        )
      )}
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
  cardHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "baseline",
    columnGap: 10,
    rowGap: 4,
    marginBottom: 10,
  },
  cardTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
    lineHeight: 21,
    flexShrink: 1,
    minWidth: 0,
  },
  cardMeta: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 17,
    flexShrink: 1,
    minWidth: 0,
    fontVariant: [...TABULAR_NUMS],
  },
  branchContainer: {
    position: "relative",
  },
  branchStemLayer: {
    position: "absolute",
    top: 2,
    left: 0,
    right: 0,
    height: NODE_SIZE,
  },
  branchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  dayCol: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    alignItems: "center",
    borderRadius: RADII.inner,
    paddingTop: 0,
  },
  nodeSlot: {
    height: NODE_SLOT_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  dayLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
  pointerSlot: {
    height: 10,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  pointerTriangle: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 6,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
  },
  detailBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.inner,
    columnGap: 10,
    rowGap: 4,
  },
  detailDay: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 17,
    flexShrink: 1,
    minWidth: 0,
  },
  detailStats: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    flexShrink: 1,
    minWidth: 0,
    fontVariant: [...TABULAR_NUMS],
  },
  emptyMessage: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  startLessonLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    flexShrink: 0,
  },
  startLessonText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
});

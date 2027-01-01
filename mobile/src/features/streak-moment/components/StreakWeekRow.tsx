import React from "react";
import { StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from "react-native";
import Animated, { type AnimatedStyle } from "react-native-reanimated";
import { Check, Moon } from "lucide-react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { SURAYT_FONTS } from "@/theme/typography";
import { getFullDayLabelNl, getShortDayLabelNl } from "../../stats/model/statsModel";
import type { StreakWeekDay } from "../model/streakMomentModel";

interface TodayMotion {
  /** The circle of today swells while its check appears. */
  todayStyle: AnimatedStyle<ViewStyle>;
  checkStyle: AnimatedStyle<ViewStyle>;
}

function describeDay({ dateIso, status, isToday }: StreakWeekDay): string {
  const state = {
    practiced: isToday ? "vandaag geoefend" : "geoefend",
    rest: "rustdag",
    upcoming: "komt nog",
  }[status];
  return `${getFullDayLabelNl(dateIso)}, ${state}`;
}

function DayColumn({
  day,
  size,
  todayStyle,
  checkStyle,
}: TodayMotion & { day: StreakWeekDay; size: number }) {
  const theme = useSuryoyeTheme();
  const { dateIso, status, isToday } = day;
  const isDoneToday = isToday && status === "practiced";
  const look = isDoneToday
    ? { backgroundColor: theme.saffron, borderWidth: 2, borderColor: theme.goldBorder }
    : {
        practiced: { backgroundColor: theme.olive },
        rest: { backgroundColor: theme.oliveSoft },
        upcoming: { borderWidth: 2, borderColor: theme.railCompleted },
      }[status];
  const iconSize = Math.round(size * 0.56);

  return (
    <View
      testID={`streak-day-${dateIso}`}
      accessible
      accessibilityLabel={describeDay(day)}
      style={styles.column}
    >
      <Text
        maxFontSizeMultiplier={1.5}
        style={[styles.label, { color: isToday ? theme.saffronText : theme.textMuted }]}
      >
        {getShortDayLabelNl(dateIso)}
      </Text>
      <Animated.View
        testID={`streak-day-dot-${dateIso}`}
        style={[
          styles.dot,
          { width: size, height: size, borderRadius: size / 2 },
          look,
          isDoneToday && todayStyle,
        ]}
      >
        {status === "practiced" ? (
          <Animated.View style={isDoneToday && checkStyle}>
            <Check
              size={iconSize}
              color={isDoneToday ? theme.onSaffron : theme.onOlive}
              strokeWidth={3.2}
            />
          </Animated.View>
        ) : null}
        {status === "rest" ? (
          <Moon size={iconSize} color={theme.oliveText} strokeWidth={2.4} />
        ) : null}
      </Animated.View>
    </View>
  );
}

/** Seven days of the streak: practised, rest day, today, or still to come. */
export const StreakWeekRow: React.FC<TodayMotion & { days: readonly StreakWeekDay[] }> = ({
  days,
  ...motion
}) => {
  const { width } = useWindowDimensions();
  const size = width < 360 ? 32 : 36;
  return (
    <View testID="streak-week-row" style={styles.row}>
      {days.map((day) => (
        <DayColumn key={day.dateIso} day={day} size={size} {...motion} />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { width: "100%", maxWidth: 360, flexDirection: "row" },
  column: { flex: 1, minWidth: 0, alignItems: "center", gap: 6 },
  label: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12, lineHeight: 16 },
  dot: { alignItems: "center", justifyContent: "center" },
});

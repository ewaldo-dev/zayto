import React from "react";
import { StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from "react-native";
import Animated, { type AnimatedStyle, type SharedValue } from "react-native-reanimated";
import { Check, Moon } from "lucide-react-native";
import { useDayRippleStyle } from "@suryoye-ui";
import { useSuryoyeTheme } from "@/theme/colors";
import { SURAYT_FONTS } from "@/theme/typography";
import { getShortDayLabelNl } from "../../stats/model/statsModel";
import {
  formatStreakWeekNl,
  type StreakMomentKind,
  type StreakWeekDay,
} from "../model/streakMomentModel";

interface WeekMotion {
  clock: SharedValue<number>;
  kind: StreakMomentKind;
  /** The circle of today swells while its check appears. */
  todayStyle: AnimatedStyle<ViewStyle>;
  checkStyle: AnimatedStyle<ViewStyle>;
}

function DayColumn({
  day,
  size,
  daysBeforeToday,
  clock,
  kind,
  todayStyle,
  checkStyle,
}: WeekMotion & { day: StreakWeekDay; size: number; daysBeforeToday: number }) {
  const theme = useSuryoyeTheme();
  const { dateIso, status, isToday } = day;
  const rippleStyle = useDayRippleStyle(clock, kind, daysBeforeToday);
  const isDoneToday = isToday && status === "practiced";
  const look = isDoneToday
    ? { backgroundColor: theme.saffron, borderWidth: 2, borderColor: theme.goldBorder }
    : {
        practiced: {
          backgroundColor: theme.olive,
          // The dark page is close to this green, so the circle needs an edge there.
          ...(theme.isDark ? { borderWidth: 2, borderColor: theme.oliveIndicator } : null),
        },
        rest: { backgroundColor: theme.oliveSoft },
        upcoming: { borderWidth: 2, borderColor: theme.railCompleted },
      }[status];
  const iconSize = Math.round(size * 0.56);

  return (
    <View testID={`streak-day-${dateIso}`} style={styles.column}>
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
          isDoneToday ? todayStyle : rippleStyle,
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
export const StreakWeekRow: React.FC<WeekMotion & { days: readonly StreakWeekDay[] }> = ({
  days,
  ...motion
}) => {
  const { width } = useWindowDimensions();
  const size = width < 360 ? 32 : 36;
  const todayIndex = days.findIndex(({ isToday }) => isToday);
  return (
    <View
      testID="streak-week-row"
      accessible
      accessibilityLabel={formatStreakWeekNl(days)}
      style={styles.row}
    >
      {days.map((day, index) => (
        <DayColumn
          key={day.dateIso}
          day={day}
          size={size}
          daysBeforeToday={todayIndex - index}
          {...motion}
        />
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

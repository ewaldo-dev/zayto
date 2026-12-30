import { StyleSheet, Text, View } from "react-native";
import { Moon } from "lucide-react-native";
import { formatRestDaysNl } from "../../../core/progress/dayStatusModel";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface RestDayRowProps {
  restDays: number;
  currentStreak: number;
}

/** One line about saved rest days. They are used automatically, so there is nothing to tap. */
export function RestDayRow({ restDays, currentStreak }: RestDayRowProps) {
  const theme = useSuryoyeTheme();
  const text = formatRestDaysNl({ restDays, currentStreak });
  if (!text) return null;

  return (
    <View style={styles.row}>
      <Moon size={14} color={theme.oliveText} style={styles.icon} />
      <Text style={[styles.text, { color: theme.textSecondary }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 12,
  },
  icon: { marginTop: 2, flexShrink: 0 },
  text: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
    minWidth: 0,
  },
});

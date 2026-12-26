import React from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { AlertTriangle } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

export type ExamWarningBannerTone = "error" | "terracotta";

export interface ExamWarningBannerProps {
  message: string;
  tone?: ExamWarningBannerTone;
  style?: StyleProp<ViewStyle>;
}

/**
 * Compact, WCAG AA warning banner used for proctoring warnings during active exams
 * and abort reasons on exam reports. Uses opaque surfaceElevated + errorText for
 * error tone (>= 5.5:1 in both light and dark modes) and disables text selection.
 */
export const ExamWarningBanner: React.FC<ExamWarningBannerProps> = ({
  message,
  tone = "error",
  style,
}) => {
  const theme = useSuryoyeTheme();
  const isTerracotta = tone === "terracotta";
  const backgroundColor = isTerracotta ? theme.terracottaSoft : theme.surfaceElevated;
  const borderColor = isTerracotta ? theme.terracotta : theme.errorText;
  const textColor = isTerracotta ? theme.terracottaText : theme.errorText;

  return (
    <View
      accessible
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor,
          borderColor,
        },
        style,
      ]}
    >
      <AlertTriangle size={15} color={textColor} style={styles.icon} />
      <Text selectable={false} style={[styles.text, { color: textColor }]}>
        {message}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  icon: {
    marginTop: 1,
    flexShrink: 0,
  },
  text: {
    flex: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 16,
  },
});

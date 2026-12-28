import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { AlertCircle } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface OnboardingErrorNoticeProps {
  message: string;
}

/**
 * Inline, calm save error for onboarding persistence failures.
 * The primary or secondary action that caused the error remains the retry route.
 */
export const OnboardingErrorNotice: React.FC<OnboardingErrorNoticeProps> = ({ message }) => {
  const theme = useSuryoyeTheme();

  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLabel={message}
      accessibilityLiveRegion="polite"
      style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <AlertCircle size={17} color={theme.errorText} style={styles.icon} />
      <Text style={[styles.text, { color: theme.textPrimary }]}>{message}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  icon: {
    marginTop: 1,
  },
  text: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
  },
});

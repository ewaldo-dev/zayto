import { StyleSheet, Text } from "react-native";
import { SuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface OnboardingStepIntroProps {
  theme: SuryoyeTheme;
  compact: boolean;
  title: string;
  subtitle: string;
}

/** Title and explanation above the one thing an onboarding step is about. */
export function OnboardingStepIntro({ theme, compact, title, subtitle }: OnboardingStepIntroProps) {
  return (
    <>
      <Text
        accessibilityRole="header"
        style={[styles.title, compact && styles.titleCompact, { color: theme.textPrimary }]}
      >
        {title}
      </Text>
      <Text
        style={[styles.subtitle, compact && styles.subtitleCompact, { color: theme.textSecondary }]}
      >
        {subtitle}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  // No `lineHeight` on headings: Android enlarges it less than the font, which cuts off the g and j.
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 23,
    textAlign: "center",
    marginBottom: 8,
  },
  titleCompact: { fontSize: 20, marginBottom: 6 },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    maxWidth: 330,
    marginBottom: 20,
  },
  subtitleCompact: { fontSize: 13, lineHeight: 19, marginBottom: 12 },
});

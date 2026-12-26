import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Lock, ShieldAlert } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

export interface ExamShieldOverlayProps {
  isPrivacyShielded: boolean;
  isSplitScreenBlocked: boolean;
}

/**
 * Full-screen anti-cheat overlay rendered above active exam content when
 * the app loses focus or enters split-screen. Actively captures touches
 * (`pointerEvents="auto"` + responder) and elevates above Android cards so
 * taps never slip through to auto-advancing answer options underneath.
 */
export const ExamShieldOverlay: React.FC<ExamShieldOverlayProps> = ({
  isPrivacyShielded,
  isSplitScreenBlocked,
}) => {
  const theme = useSuryoyeTheme();

  if (!isPrivacyShielded && !isSplitScreenBlocked) {
    return null;
  }

  const isSplit = isSplitScreenBlocked;

  return (
    <View
      testID="exam-shield-overlay"
      pointerEvents="auto"
      onStartShouldSetResponder={() => true}
      accessibilityViewIsModal
      importantForAccessibility="yes"
      style={[styles.overlay, { backgroundColor: theme.background }]}
    >
      {isSplit ? (
        <ShieldAlert size={38} color={theme.errorText} />
      ) : (
        <Lock size={36} color={theme.primaryText} />
      )}
      <Text selectable={false} style={[styles.title, { color: theme.textPrimary }]}>
        {isSplit ? "Sluit split-screen om verder te gaan" : "Toets gepauzeerd"}
      </Text>
      <Text selectable={false} style={[styles.subtitle, { color: theme.textSecondary }]}>
        {isSplit
          ? "Tijdens een toets moet Zayto op volledig scherm openstaan."
          : "Keer direct terug naar de toets om verder te gaan."}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    zIndex: 99,
    elevation: 20,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 20,
    marginTop: 14,
    textAlign: "center",
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    marginTop: 8,
    textAlign: "center",
    lineHeight: 20,
    maxWidth: 340,
  },
});

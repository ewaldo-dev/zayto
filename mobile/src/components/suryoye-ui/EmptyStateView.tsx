import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { SuryoyeButton } from "./SuryoyeButton";

export interface EmptyStateViewProps {
  message: string;
  actionLabel?: string;
  onAction: () => void;
  icon?: React.ReactNode;
}

/**
 * Shared centered empty/not-found fallback view using SuryoyeButton
 * so fallback actions remain WCAG AA compliant.
 */
export const EmptyStateView: React.FC<EmptyStateViewProps> = ({
  message,
  actionLabel = "Terug",
  onAction,
  icon,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View style={styles.container}>
      {icon}
      <Text style={[styles.message, { color: theme.textSecondary }]}>{message}</Text>
      <SuryoyeButton label={actionLabel} onPress={onAction} style={styles.button} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 16,
  },
  message: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    textAlign: "center",
  },
  button: {
    paddingHorizontal: 24,
  },
});

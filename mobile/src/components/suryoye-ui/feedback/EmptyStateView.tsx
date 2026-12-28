import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { centeredContentStyle } from "@/theme/layout";
import { SURAYT_FONTS } from "@/theme/typography";
import {
  SuryoyeButton,
  SuryoyeButtonHaptic,
  SuryoyeButtonVariant,
} from "../controls/SuryoyeButton";

export interface EmptyStateViewProps {
  title?: string;
  message: string;
  actionLabel?: string;
  actionVariant?: SuryoyeButtonVariant;
  actionHaptic?: SuryoyeButtonHaptic;
  actionIcon?: React.ReactNode;
  onAction?: () => void;
  icon?: React.ReactNode;
}

/**
 * Shared centered empty/not-found/locked fallback view using SuryoyeButton
 * so fallback actions remain WCAG AA compliant.
 */
export const EmptyStateView: React.FC<EmptyStateViewProps> = ({
  title,
  message,
  actionLabel = "Terug",
  actionVariant = "primary",
  actionHaptic = "impact",
  actionIcon,
  onAction,
  icon,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View style={[styles.container, centeredContentStyle]}>
      {icon}
      {Boolean(title) && <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>}
      <Text style={[styles.message, { color: theme.textSecondary }]}>{message}</Text>
      {onAction && actionLabel ? (
        <SuryoyeButton
          label={actionLabel}
          variant={actionVariant}
          haptic={actionHaptic}
          icon={actionIcon}
          onPress={onAction}
          style={styles.button}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 14,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 18,
    textAlign: "center",
  },
  message: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
  },
  button: {
    marginTop: 4,
    paddingHorizontal: 24,
  },
});

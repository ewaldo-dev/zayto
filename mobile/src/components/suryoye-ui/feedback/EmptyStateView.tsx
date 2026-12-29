import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { centeredContentStyle } from "@/theme/layout";
import { SURAYT_FONTS } from "@/theme/typography";
import {
  SuryoyeButton,
  SuryoyeButtonHaptic,
  SuryoyeButtonVariant,
} from "../controls/SuryoyeButton";

export type EmptyStateVariant = "fullscreen" | "inline";

export interface EmptyStateViewProps {
  variant?: EmptyStateVariant;
  title?: string;
  message: string;
  actionLabel?: string;
  actionVariant?: SuryoyeButtonVariant;
  actionHaptic?: SuryoyeButtonHaptic;
  actionIcon?: LucideIcon;
  onAction?: () => void;
  icon?: React.ReactNode;
  testID?: string;
}

/**
 * Shared centered empty/not-found/locked fallback view using SuryoyeButton
 * so fallback actions remain WCAG AA compliant.
 */
export const EmptyStateView: React.FC<EmptyStateViewProps> = ({
  variant = "fullscreen",
  title,
  message,
  actionLabel = "Terug",
  actionVariant = "primary",
  actionHaptic = "selection",
  actionIcon,
  onAction,
  icon,
  testID,
}) => {
  const theme = useSuryoyeTheme();
  const isInline = variant === "inline";

  return (
    <View
      testID={testID}
      style={isInline ? styles.inlineContainer : [styles.container, centeredContentStyle]}
    >
      {icon}
      {Boolean(title) && (
        <Text
          accessibilityRole="header"
          style={[isInline ? styles.inlineTitle : styles.title, { color: theme.textPrimary }]}
        >
          {title}
        </Text>
      )}
      <Text
        style={[isInline ? styles.inlineMessage : styles.message, { color: theme.textSecondary }]}
      >
        {message}
      </Text>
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
  inlineContainer: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 18,
    textAlign: "center",
  },
  inlineTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
    textAlign: "center",
  },
  message: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
  },
  inlineMessage: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: "center",
  },
  button: {
    marginTop: 4,
    paddingHorizontal: 24,
  },
});

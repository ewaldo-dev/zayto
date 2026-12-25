import React from "react";
import { StyleProp, StyleSheet, Text, ViewStyle } from "react-native";
import * as Haptics from "expo-haptics";
import { useSuryoyeTheme } from "../../theme/colors";
import { RADII } from "../../theme/tokens";
import { SURAYT_FONTS } from "../../theme/typography";
import { PressableScale } from "./PressableScale";

export type SuryoyeButtonVariant = "primary" | "secondary" | "growth";

interface SuryoyeButtonProps {
  label: string;
  onPress: () => void;
  variant?: SuryoyeButtonVariant;
  disabled?: boolean;
  icon?: React.ReactNode;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared action button matching Zayto's parchment design system:
 * 48px minimum height, 14px radius, press scale feedback, and explicit
 * disabled surface/text tokens (no faded opacity text).
 */
export const SuryoyeButton: React.FC<SuryoyeButtonProps> = ({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  icon,
  accessibilityLabel,
  style,
}) => {
  const theme = useSuryoyeTheme();

  const backgroundColor = disabled
    ? theme.disabledSurface
    : variant === "secondary"
      ? theme.surfaceElevated
      : variant === "growth"
        ? theme.olive
        : theme.primary;

  const borderColor = disabled
    ? theme.border
    : variant === "secondary"
      ? theme.borderStrong
      : backgroundColor;

  const textColor = disabled
    ? theme.disabledText
    : variant === "secondary"
      ? theme.textPrimary
      : variant === "growth"
        ? theme.onOlive
        : theme.onPrimary;

  return (
    <PressableScale
      onPress={() => {
        if (disabled) return;
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      disabled={disabled}
      showPressTint={variant === "secondary"}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={[
        styles.button,
        {
          backgroundColor,
          borderColor,
          borderWidth: variant === "secondary" && !disabled ? 1.5 : 1,
        },
        style,
      ]}
    >
      {icon}
      <Text style={[styles.label, { color: textColor }]}>{label}</Text>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: RADII.inner,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  label: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    flexShrink: 1,
    textAlign: "center",
  },
});

import React from "react";
import { ActivityIndicator, StyleProp, StyleSheet, Text, TextStyle, ViewStyle } from "react-native";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../theme/colors";
import { RADII } from "../../theme/tokens";
import { SURAYT_FONTS } from "../../theme/typography";
import { PressableScale } from "./PressableScale";

export type SuryoyeButtonVariant = "primary" | "secondary" | "growth";
export type SuryoyeButtonHaptic = "impact" | "selection" | "success" | "none";

interface SuryoyeButtonProps {
  label: string;
  onPress: () => void;
  variant?: SuryoyeButtonVariant;
  haptic?: SuryoyeButtonHaptic;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
}

/**
 * Shared action button matching Zayto's parchment design system:
 * 48px minimum height, 14px radius, press scale feedback, loading spinner support,
 * and explicit disabled surface/text tokens (no faded opacity text).
 */
export const SuryoyeButton: React.FC<SuryoyeButtonProps> = ({
  label,
  onPress,
  variant = "primary",
  haptic = "impact",
  disabled = false,
  loading = false,
  icon,
  accessibilityLabel,
  testID,
  style,
  labelStyle,
}) => {
  const theme = useSuryoyeTheme();
  const isDisabled = disabled || loading;

  const backgroundColor =
    disabled && !loading
      ? theme.disabledSurface
      : variant === "secondary"
        ? theme.surfaceElevated
        : variant === "growth"
          ? theme.olive
          : theme.primary;

  const borderColor =
    disabled && !loading
      ? theme.border
      : variant === "secondary"
        ? theme.borderStrong
        : backgroundColor;

  const textColor =
    disabled && !loading
      ? theme.disabledText
      : variant === "secondary"
        ? theme.textPrimary
        : variant === "growth"
          ? theme.onOlive
          : theme.onPrimary;

  return (
    <PressableScale
      testID={testID}
      onPress={() => {
        if (isDisabled) return;
        if (haptic === "impact") {
          triggerImpactHaptic();
        } else if (haptic === "selection") {
          triggerSelectionHaptic();
        } else if (haptic === "success") {
          triggerNotificationHaptic("success");
        }
        onPress();
      }}
      disabled={isDisabled}
      showPressTint={variant === "secondary"}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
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
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <>
          {icon}
          <Text style={[styles.label, { color: textColor }, labelStyle]}>{label}</Text>
        </>
      )}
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

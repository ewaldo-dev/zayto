import React from "react";
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../theme/colors";
import { RADII } from "../../theme/tokens";
import { SURAYT_FONTS } from "../../theme/typography";
import { PressableScale } from "./PressableScale";

export type SuryoyeButtonVariant =
  | "primary"
  | "secondary"
  | "growth"
  | "saffron"
  | "terracotta"
  | "ghost";
export type SuryoyeButtonHaptic = "impact" | "selection" | "success" | "none";

interface SuryoyeButtonProps {
  label: string;
  onPress: () => void;
  variant?: SuryoyeButtonVariant;
  haptic?: SuryoyeButtonHaptic;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  accessibilityLabel?: string;
  accessibilityHint?: string;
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
  haptic = "none",
  disabled = false,
  loading = false,
  icon,
  trailingIcon,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
  labelStyle,
}) => {
  const theme = useSuryoyeTheme();
  const isDisabled = disabled || loading;

  const backgroundColor =
    disabled && !loading
      ? theme.disabledSurface
      : variant === "ghost"
        ? "transparent"
        : variant === "secondary"
          ? theme.surfaceElevated
          : variant === "growth"
            ? theme.olive
            : variant === "saffron"
              ? theme.saffron
              : variant === "terracotta"
                ? theme.terracotta
                : theme.primary;

  const borderColor =
    disabled && !loading
      ? variant === "ghost"
        ? "transparent"
        : variant === "growth"
          ? theme.disabledSurface
          : theme.border
      : variant === "ghost"
        ? "transparent"
        : variant === "secondary"
          ? theme.borderStrong
          : backgroundColor;

  const borderWidth =
    variant === "ghost" ? 0 : variant === "secondary" || variant === "growth" ? 1.5 : 1;

  const textColor =
    disabled && !loading
      ? theme.disabledText
      : variant === "secondary" || variant === "ghost"
        ? theme.textPrimary
        : variant === "growth"
          ? theme.onOlive
          : variant === "saffron"
            ? theme.onSaffron
            : variant === "terracotta"
              ? theme.onTerracotta
              : theme.onPrimary;

  const showPressTint = variant === "secondary" || variant === "ghost";
  const flattenedLabel = StyleSheet.flatten(labelStyle);
  const resolvedLineHeight =
    flattenedLabel?.lineHeight ?? Math.round((flattenedLabel?.fontSize ?? 15) * 1.33);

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
      showPressTint={showPressTint}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={[
        styles.button,
        {
          backgroundColor,
          borderColor,
          borderWidth,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <>
          {icon ? (
            <View testID="button-icon-wrap" style={styles.iconWrap}>
              {icon}
            </View>
          ) : null}
          <Text
            textBreakStrategy="simple"
            style={[
              styles.label,
              { color: textColor },
              labelStyle,
              { lineHeight: resolvedLineHeight },
            ]}
          >
            {label}
          </Text>
          {trailingIcon ? (
            <View testID="button-trailing-icon-wrap" style={styles.iconWrap}>
              {trailingIcon}
            </View>
          ) : null}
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
  iconWrap: {
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    flexShrink: 1,
    textAlign: "center",
    includeFontPadding: false,
    textAlignVertical: "center",
  },
});

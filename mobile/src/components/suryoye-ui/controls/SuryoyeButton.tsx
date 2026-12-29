import React from "react";
import {
  ActivityIndicator,
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  useWindowDimensions,
  View,
  ViewStyle,
} from "react-native";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "@/core/utils/hapticsUtils";
import { useSuryoyeTheme } from "@/theme/colors";
import { RADII } from "@/theme/tokens";
import { SURAYT_FONTS } from "@/theme/typography";
import { PressableScale } from "./PressableScale";

export type SuryoyeButtonVariant =
  "primary" | "secondary" | "growth" | "saffron" | "terracotta" | "error" | "ghost";
export type SuryoyeButtonSize = "md" | "sm";
export type SuryoyeButtonHaptic = "impact" | "selection" | "success" | "none";

export interface SuryoyeButtonProps {
  label: string;
  onPress: () => void;
  variant?: SuryoyeButtonVariant;
  size?: SuryoyeButtonSize;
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
 * 48px minimum height (`md`) or 44px compact dock height (`sm`), 14px radius,
 * press scale feedback, loading spinner support, and explicit disabled surface/text tokens.
 */
export const SuryoyeButton: React.FC<SuryoyeButtonProps> = ({
  label,
  onPress,
  variant = "primary",
  size = "md",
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
  const { fontScale } = useWindowDimensions();
  const isDisabled = disabled || loading;
  const isSmall = size === "sm";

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
                : variant === "error"
                  ? theme.error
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
              : variant === "error"
                ? theme.onError
                : theme.onPrimary;

  const showPressTint = variant === "secondary" || variant === "ghost";
  const baseFontSize = isSmall ? 13.5 : 15;
  const flattenedLabel = StyleSheet.flatten(labelStyle);
  // Android enlarges line heights less than small text, which cuts off descenders ("g"). With
  // enlarged system fonts the natural line height of the font is used instead.
  const usesNaturalLineHeight = Platform.OS === "android" && fontScale > 1;
  const resolvedLineHeight =
    flattenedLabel?.lineHeight ??
    (usesNaturalLineHeight
      ? undefined
      : Math.round((flattenedLabel?.fontSize ?? baseFontSize) * 1.33));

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
      borderRadius={RADII.inner}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={[
        styles.button,
        isSmall && styles.buttonSmall,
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
            <View testID={testID ? `${testID}-icon-wrap` : undefined} style={styles.iconWrap}>
              {icon}
            </View>
          ) : null}
          <Text
            textBreakStrategy="simple"
            style={[
              styles.label,
              isSmall && styles.labelSmall,
              { color: textColor },
              labelStyle,
              { lineHeight: resolvedLineHeight },
            ]}
          >
            {label}
          </Text>
          {trailingIcon ? (
            <View
              testID={testID ? `${testID}-trailing-icon-wrap` : undefined}
              style={styles.iconWrap}
            >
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
  buttonSmall: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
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
  labelSmall: {
    fontSize: 13.5,
  },
});

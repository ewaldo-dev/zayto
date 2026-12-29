import React from "react";
import {
  ActivityIndicator,
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewStyle,
} from "react-native";
import type { LucideIcon } from "lucide-react-native";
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
  /** Icon component; the button owns its color and size, also while disabled. */
  icon?: LucideIcon;
  trailingIcon?: LucideIcon;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared action button matching Zayto's parchment design system:
 * 48px minimum height (`md`) or 44px compact dock height (`sm`), 14px radius,
 * press scale feedback, loading spinner support, and explicit disabled surface/text tokens.
 * Disabled filled variants keep a readable label because it can carry an instruction. Disabled
 * `secondary` and `ghost` have no fill to lose, so their dimmer label signals the state.
 */
export const SuryoyeButton: React.FC<SuryoyeButtonProps> = ({
  label,
  onPress,
  variant = "primary",
  size = "md",
  haptic = "none",
  disabled = false,
  loading = false,
  icon: Icon,
  trailingIcon: TrailingIcon,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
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

  const isUnfilled = variant === "secondary" || variant === "ghost";
  const textColor =
    disabled && !loading
      ? isUnfilled
        ? theme.disabledText
        : theme.textMuted
      : isUnfilled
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

  const iconSize = isSmall ? 15 : 17;
  const baseFontSize = isSmall ? 13.5 : 15;
  // Android enlarges line heights less than small text, which cuts off descenders ("g"). With
  // enlarged system fonts the natural line height of the font is used instead.
  const usesNaturalLineHeight = Platform.OS === "android" && fontScale > 1;
  const lineHeight = usesNaturalLineHeight ? undefined : Math.round(baseFontSize * 1.33);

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
      showPressTint={isUnfilled}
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
          {Icon ? (
            <View testID={testID ? `${testID}-icon-wrap` : undefined} style={styles.iconWrap}>
              <Icon size={iconSize} color={textColor} />
            </View>
          ) : null}
          <Text
            textBreakStrategy="simple"
            style={[styles.label, isSmall && styles.labelSmall, { color: textColor, lineHeight }]}
          >
            {label}
          </Text>
          {TrailingIcon ? (
            <View
              testID={testID ? `${testID}-trailing-icon-wrap` : undefined}
              style={styles.iconWrap}
            >
              <TrailingIcon size={iconSize} color={textColor} />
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

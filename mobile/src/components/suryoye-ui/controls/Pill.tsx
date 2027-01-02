import React from "react";
import {
  ActivityIndicator,
  Insets,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";
import { triggerSelectionHaptic } from "@/core/utils/hapticsUtils";
import { SuryoyeTheme, useSuryoyeTheme, withAlpha } from "@/theme/colors";
import { LETTER_SPACING, RADII } from "@/theme/tokens";
import {
  containsSyriacScript,
  padSertoText,
  SERTO_FONT_SCALE,
  SERTO_LINE_HEIGHT_SCALE,
  SURAYT_FONTS,
} from "@/theme/typography";

const LATIN_LETTER_REGEX = /[A-Za-z\u00C0-\u024F]/;

function isPureSyriacLabel(text: string): boolean {
  return containsSyriacScript(text) && !LATIN_LETTER_REGEX.test(text);
}

export type PillTone =
  | "primary"
  | "olive"
  | "gold"
  | "terracotta"
  | "error"
  | "neutral"
  | "elevated"
  | "solidPrimary"
  | "solidTranslucent"
  | "solidSuccess"
  | "solidTerracotta"
  | "solidError";

export type PillSize = "xs" | "sm" | "md";

/** Shared leading-icon sizes for static badges and interactive pills. */
export const PILL_ICON_SIZE: Record<PillSize, number> = {
  xs: 11,
  sm: 13,
  md: 15,
};

export interface PillBaseProps {
  label: string;
  tone?: PillTone;
  bordered?: boolean;
  selectable?: boolean;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  uppercase?: boolean;
  /** Allows the pill and its label to shrink inside constrained flex rows (e.g. sheet headers). */
  shrinkable?: boolean;
  numberOfLines?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

export interface StaticPillProps extends PillBaseProps {
  size?: PillSize;
  onPress?: undefined;
  accessibilityRole?: undefined;
  selected?: undefined;
  checked?: undefined;
  haptic?: undefined;
  disabled?: undefined;
  loading?: undefined;
  hitSlop?: undefined;
}

export interface InteractiveButtonPillProps extends PillBaseProps {
  size?: Exclude<PillSize, "xs">;
  onPress: () => void;
  accessibilityRole?: "button";
  selected?: boolean;
  checked?: undefined;
  haptic?: boolean;
  disabled?: boolean;
  /** Replaces the leading icon with a spinner and blocks presses, like `AudioIconButton`. */
  loading?: boolean;
  hitSlop?: Insets | number;
}

export interface InteractiveSwitchPillProps extends PillBaseProps {
  size?: Exclude<PillSize, "xs">;
  onPress: () => void;
  accessibilityRole: "switch";
  checked: boolean;
  selected?: undefined;
  haptic?: boolean;
  disabled?: boolean;
  loading?: undefined;
  hitSlop?: Insets | number;
}

export type PillProps = StaticPillProps | InteractiveButtonPillProps | InteractiveSwitchPillProps;

const DEFAULT_HIT_SLOP: Record<Exclude<PillSize, "xs">, Insets> = {
  sm: { top: 10, bottom: 10, left: 8, right: 8 },
  md: { top: 8, bottom: 8, left: 8, right: 8 },
};

/** Vertical-only hitSlop for interactive pills in rows with rowGap >= 8. */
export const PILL_ROW_HIT_SLOP: Insets = { top: 4, bottom: 4, left: 0, right: 0 };

/** Vertical-only hitSlop for interactive pills in single-row horizontal ScrollViews. */
export const PILL_SCROLL_ROW_HIT_SLOP: Insets = { top: 10, bottom: 10, left: 0, right: 0 };

/**
 * Shared WCAG-compliant status badge and interactive chip/switch pill.
 * Renders a plain View when static, or a Pressable with a >= 44px effective
 * touch target when interactive. Haptics default to false to avoid double cues.
 */
export const Pill: React.FC<PillProps> = ({
  label,
  tone = "primary",
  size = "sm",
  bordered,
  selectable,
  leadingIcon,
  trailingIcon,
  uppercase = false,
  shrinkable = false,
  numberOfLines,
  style,
  accessibilityLabel,
  accessibilityHint,
  testID,
  onPress,
  accessibilityRole,
  selected,
  checked,
  haptic = false,
  disabled: disabledProp = false,
  loading = false,
  hitSlop,
}) => {
  const theme = useSuryoyeTheme();
  const disabled = disabledProp || loading;

  const isDisabledInteractive = Boolean(onPress && disabled);
  const isActiveDisabled = Boolean(selected || checked);
  const colors = isDisabledInteractive
    ? isActiveDisabled
      ? { bg: theme.disabledSurface, text: theme.textSecondary, border: theme.borderStrong }
      : { bg: theme.disabledSurface, text: theme.disabledText, border: theme.border }
    : resolvePillColors(tone, theme);
  const isBordered = isDisabledInteractive || (bordered ?? tone === "error");
  const effectiveSize: PillSize = onPress && size === "xs" ? "sm" : size;
  const sizeStyles = SIZE_STYLES[effectiveSize];
  const pureSyriac = isPureSyriacLabel(label);
  const displayLabel = pureSyriac ? padSertoText(label) : label;
  const baseFontSize =
    typeof sizeStyles.text.fontSize === "number" ? sizeStyles.text.fontSize : 11.5;
  const sertoFontSize = Math.round(baseFontSize * SERTO_FONT_SCALE);
  const sertoOverride: TextStyle | null = pureSyriac
    ? {
        fontFamily: SURAYT_FONTS.sertoRegular,
        fontSize: sertoFontSize,
        lineHeight: Math.round(sertoFontSize * SERTO_LINE_HEIGHT_SCALE),
        writingDirection: "rtl",
        includeFontPadding: true,
        paddingHorizontal: 2,
      }
    : null;
  const containerStyle: StyleProp<ViewStyle> = [
    styles.base,
    shrinkable ? styles.shrinkable : null,
    sizeStyles.container,
    onPress ? styles.interactiveTarget : null,
    {
      backgroundColor: colors.bg,
      borderColor: isBordered ? colors.border : "transparent",
    },
    style,
  ];
  const labelStyle: StyleProp<TextStyle> = [
    styles.text,
    shrinkable ? styles.shrinkableText : null,
    sizeStyles.text,
    { color: colors.text },
    uppercase && !pureSyriac && styles.uppercase,
    sertoOverride ?? styles.tabularNums,
  ];

  const content = (
    <>
      {loading ? (
        <ActivityIndicator
          testID="pill-loading"
          size={PILL_ICON_SIZE[effectiveSize]}
          color={colors.text}
        />
      ) : (
        leadingIcon
      )}
      <Text selectable={selectable} style={labelStyle} numberOfLines={numberOfLines}>
        {displayLabel}
      </Text>
      {trailingIcon}
    </>
  );

  if (!onPress) {
    return (
      <View
        testID={testID}
        style={containerStyle}
        accessible={Boolean(accessibilityLabel)}
        accessibilityLabel={accessibilityLabel}
      >
        {content}
      </View>
    );
  }

  const interactiveSize: Exclude<PillSize, "xs"> = effectiveSize === "xs" ? "sm" : effectiveSize;
  const resolvedRole = accessibilityRole ?? "button";
  const resolvedState =
    resolvedRole === "switch"
      ? { checked: Boolean(checked), disabled: Boolean(disabled) }
      : {
          ...(selected !== undefined ? { selected } : {}),
          ...(disabled ? { disabled: true } : {}),
          ...(loading ? { busy: true } : {}),
        };

  return (
    <Pressable
      testID={testID}
      onPress={() => {
        if (disabled) return;
        if (haptic) triggerSelectionHaptic();
        onPress();
      }}
      disabled={disabled}
      hitSlop={hitSlop ?? DEFAULT_HIT_SLOP[interactiveSize]}
      accessibilityRole={resolvedRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={resolvedState}
      style={({ pressed }) => [containerStyle, { opacity: !disabled && pressed ? 0.8 : 1 }]}
    >
      {content}
    </Pressable>
  );
};

/**
 * Resolves background, foreground, and border tokens for a Pill tone.
 * Exported so callers can derive matching icon colors and score accents
 * from the same source of truth.
 */
export function resolvePillColors(
  tone: PillTone,
  theme: SuryoyeTheme
): { bg: string; text: string; border: string } {
  switch (tone) {
    case "olive":
      return { bg: theme.oliveSoft, text: theme.oliveText, border: theme.oliveText };
    case "gold":
      return { bg: theme.goldSoft, text: theme.saffronText, border: theme.goldBorder };
    case "terracotta":
      return {
        bg: theme.terracottaSoft,
        text: theme.terracottaText,
        border: theme.terracottaText,
      };
    case "error":
      return {
        bg: theme.surfaceElevated,
        text: theme.errorText,
        border: theme.errorText,
      };
    case "neutral":
      return { bg: theme.surface, text: theme.textSecondary, border: theme.border };
    case "elevated":
      return {
        bg: theme.surfaceElevated,
        text: theme.textSecondary,
        border: theme.border,
      };
    case "solidPrimary":
      return { bg: theme.primary, text: theme.onPrimary, border: theme.primary };
    case "solidTranslucent":
      return {
        bg: withAlpha(theme.celebrationBackdrop, 0.24),
        text: theme.onSolid,
        border: withAlpha(theme.onSolid, 0.3),
      };
    case "solidSuccess":
      return { bg: theme.success, text: theme.onSuccess, border: theme.success };
    case "solidTerracotta":
      return { bg: theme.terracotta, text: theme.onTerracotta, border: theme.terracotta };
    case "solidError":
      return { bg: theme.error, text: theme.onError, border: theme.error };
    case "primary":
    default:
      return { bg: theme.primarySoft, text: theme.primaryText, border: theme.primaryIndicator };
  }
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    maxWidth: "100%",
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  shrinkable: {
    flexShrink: 1,
    minWidth: 0,
  },
  interactiveTarget: {
    minHeight: 36,
    minWidth: 44,
  },
  text: {
    fontFamily: SURAYT_FONTS.latinBold,
    flexShrink: 1,
  },
  shrinkableText: {
    minWidth: 0,
  },
  /** Keeps counters and timers from shifting while they change. */
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
  uppercase: {
    letterSpacing: LETTER_SPACING.badge,
    textTransform: "uppercase",
  },
});

const SIZE_STYLES: Record<PillSize, { container: ViewStyle; text: TextStyle }> = {
  xs: {
    container: { paddingHorizontal: 8, paddingVertical: 2, gap: 4 },
    text: { fontSize: 10.5 },
  },
  sm: {
    container: { paddingHorizontal: 10, paddingVertical: 4, gap: 5 },
    text: { fontSize: 11.5 },
  },
  md: {
    container: { paddingHorizontal: 12, paddingVertical: 6, gap: 6 },
    text: { fontSize: 12.5 },
  },
};

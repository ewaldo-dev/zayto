import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Check } from "lucide-react-native";
import { triggerSelectionHaptic } from "@/core/utils/hapticsUtils";
import { useSuryoyeTheme } from "@/theme/colors";
import { RADII } from "@/theme/tokens";
import { SURAYT_FONTS } from "@/theme/typography";

export interface SheetOptionRowProps {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  selected: boolean;
  accessibilityRole?: "button" | "radio" | "switch";
  accessibilityLabel?: string;
  accessibilityHint?: string;
  disabled?: boolean;
  haptic?: boolean;
  onPress: () => void;
}

/**
 * Selectable option row for settings and filter/sort bottom sheets.
 */
export const SheetOptionRow: React.FC<SheetOptionRowProps> = ({
  icon,
  title,
  subtitle,
  selected,
  accessibilityRole = "button",
  accessibilityLabel,
  accessibilityHint,
  disabled = false,
  haptic = true,
  onPress,
}) => {
  const theme = useSuryoyeTheme();

  const isButton = accessibilityRole === "button";
  const handlePress = () => {
    if (disabled) return;
    if (haptic) triggerSelectionHaptic();
    onPress();
  };

  // Android announces a radio through `checked`; iOS reads `selected`.
  const baseState = {
    ...(accessibilityRole !== "switch" && { selected }),
    ...(!isButton && { checked: selected }),
  };
  const accessibilityState = disabled ? { ...baseState, disabled: true } : baseState;
  const disabledColor = selected ? theme.textSecondary : theme.disabledText;
  const textColor = disabled ? disabledColor : theme.textPrimary;
  const subtitleColor = disabled ? disabledColor : theme.textSecondary;
  const checkColor = disabled ? theme.textSecondary : theme.primaryText;
  const backgroundColor = disabled
    ? theme.disabledSurface
    : selected
      ? theme.primarySoft
      : theme.surface;
  const borderColor = disabled
    ? selected
      ? theme.borderStrong
      : theme.border
    : selected
      ? theme.primaryIndicator
      : theme.border;

  return (
    <Pressable
      disabled={disabled}
      onPress={handlePress}
      // React Native Web only maps the spacebar to a press for buttons, not for radios or switches.
      onKeyDown={
        Platform.OS === "web" && !isButton
          ? (event) => {
              if (event.nativeEvent.key !== " ") return;
              event.preventDefault();
              handlePress();
            }
          : undefined
      }
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={accessibilityState}
      // React Native Web drops `accessibilityState`.
      aria-checked={isButton ? undefined : selected}
      style={({ pressed }) => [
        styles.optionRow,
        {
          backgroundColor,
          borderColor,
          opacity: !disabled && pressed ? 0.85 : 1,
        },
      ]}
    >
      {icon}
      <View style={styles.textWrap}>
        <Text style={[styles.optionTitle, { color: textColor }]}>{title}</Text>
        {Boolean(subtitle) && (
          <Text style={[styles.optionSub, { color: subtitleColor }]}>{subtitle}</Text>
        )}
      </View>
      {selected && <Check size={16} color={checkColor} />}
    </Pressable>
  );
};

export interface SheetActionRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  accessibilityLabel?: string;
  haptic?: boolean;
  onPress: () => void;
}

/**
 * Action menu row for learning-path and context bottom sheets.
 */
export const SheetActionRow: React.FC<SheetActionRowProps> = ({
  icon,
  title,
  subtitle,
  accessibilityLabel,
  haptic = false,
  onPress,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <Pressable
      onPress={() => {
        if (haptic) triggerSelectionHaptic();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.actionRow,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {icon}
      <View style={styles.textWrap}>
        <Text style={[styles.actionTitle, { color: theme.textPrimary }]}>{title}</Text>
        {Boolean(subtitle) && (
          <Text style={[styles.actionSub, { color: theme.textSecondary }]}>{subtitle}</Text>
        )}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 44,
    borderRadius: RADII.inner,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: RADII.inner,
    borderWidth: 1,
    padding: 14,
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
  },
  optionTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13.5,
  },
  optionSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  actionTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
  },
  actionSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: 2,
  },
});

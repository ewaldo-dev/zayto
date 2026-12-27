import React, { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { ChevronRight, ExternalLink } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

const ROW_PADDING_H = 16;
const ICON_SLOT_WIDTH = 22;
const ROW_GAP = 12;
const DIVIDER_INSET = ROW_PADDING_H + ICON_SLOT_WIDTH + ROW_GAP;

interface BaseRowProps {
  icon: ReactNode;
  label: string;
  sublabel?: string;
  helperText?: string;
  noticeText?: string;
  statusText?: string;
  accessibilityHint?: string;
  showDivider?: boolean;
}

interface SettingsActionRowProps extends BaseRowProps {
  onPress: () => void;
  trailing?: "chevron" | "external" | "none";
  accessibilityRole?: "button" | "link";
  accessibilityLabel?: string;
  labelColor?: string;
  disabled?: boolean;
}

interface SettingsToggleRowProps extends BaseRowProps {
  value: boolean;
  onValueChange: (nextValue: boolean) => void;
  accessibilityLabel?: string;
  disabled?: boolean;
}

function RowDivider({ visible }: { visible?: boolean }) {
  const theme = useSuryoyeTheme();
  if (!visible) return null;
  return <View style={[styles.divider, { backgroundColor: theme.border }]} />;
}

/**
 * Interactive settings row with a minimum 52dp tap target and a text-aligned divider.
 */
export function SettingsActionRow({
  icon,
  label,
  sublabel,
  statusText,
  showDivider = false,
  onPress,
  trailing = "chevron",
  accessibilityRole = "button",
  accessibilityLabel,
  accessibilityHint,
  labelColor,
  disabled = false,
}: SettingsActionRowProps) {
  const theme = useSuryoyeTheme();
  const resolvedLabelColor = disabled ? theme.disabledText : (labelColor ?? theme.textPrimary);
  const resolvedSublabelColor = disabled ? theme.disabledText : theme.textMuted;
  const trailingColor = disabled ? theme.disabledText : theme.textMuted;

  return (
    <View>
      <RowDivider visible={showDivider} />
      <Pressable
        onPress={disabled ? undefined : onPress}
        disabled={disabled}
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={accessibilityHint}
        accessibilityState={disabled ? { disabled: true } : undefined}
        style={({ pressed }) => [
          styles.row,
          !disabled && pressed ? { backgroundColor: theme.surface } : undefined,
        ]}
      >
        <View style={[styles.iconSlot, disabled ? styles.disabledContent : undefined]}>{icon}</View>
        <View style={styles.textCol}>
          <Text style={[styles.label, { color: resolvedLabelColor }]}>{label}</Text>
          {sublabel ? (
            <Text style={[styles.sublabel, { color: resolvedSublabelColor }]}>{sublabel}</Text>
          ) : null}
          {statusText ? (
            <Text style={[styles.statusText, { color: theme.terracottaText }]}>{statusText}</Text>
          ) : null}
        </View>
        {trailing === "chevron" ? (
          <ChevronRight
            size={18}
            color={trailingColor}
            style={disabled ? styles.disabledContent : undefined}
          />
        ) : null}
        {trailing === "external" ? (
          <ExternalLink
            size={16}
            color={trailingColor}
            style={disabled ? styles.disabledContent : undefined}
          />
        ) : null}
      </Pressable>
    </View>
  );
}

/**
 * Toggle settings row with Switch control, helper copy, and text-aligned divider.
 */
export function SettingsToggleRow({
  icon,
  label,
  sublabel,
  helperText,
  noticeText,
  statusText,
  showDivider = false,
  value,
  onValueChange,
  accessibilityLabel,
  accessibilityHint,
  disabled = false,
}: SettingsToggleRowProps) {
  const theme = useSuryoyeTheme();
  const isMultiline = Boolean(sublabel || helperText || noticeText || statusText);
  const labelColor = disabled ? theme.disabledText : theme.textPrimary;
  const sublabelColor = disabled ? theme.disabledText : theme.textMuted;

  return (
    <View>
      <RowDivider visible={showDivider} />
      <View style={styles.row}>
        <View
          style={[
            styles.iconSlot,
            isMultiline ? styles.iconSlotTop : undefined,
            disabled ? styles.disabledContent : undefined,
          ]}
        >
          {icon}
        </View>
        <View style={styles.textCol}>
          <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
          {sublabel ? (
            <Text style={[styles.sublabel, { color: sublabelColor }]}>{sublabel}</Text>
          ) : null}
          {helperText ? (
            <Text style={[styles.helperText, { color: theme.textSecondary }]}>{helperText}</Text>
          ) : null}
          {noticeText ? (
            <Text style={[styles.helperText, { color: theme.terracottaText }]}>{noticeText}</Text>
          ) : null}
          {statusText ? (
            <Text style={[styles.statusText, { color: theme.terracottaText }]}>{statusText}</Text>
          ) : null}
        </View>
        <Switch
          value={value}
          onValueChange={disabled ? undefined : onValueChange}
          disabled={disabled}
          trackColor={{ false: theme.border, true: theme.primary }}
          thumbColor={theme.onPrimary}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={accessibilityHint}
          accessibilityState={{ disabled }}
          style={disabled ? styles.disabledContent : undefined}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  divider: {
    height: 1,
    marginLeft: DIVIDER_INSET,
  },
  row: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: ROW_PADDING_H,
    paddingVertical: 12,
    gap: ROW_GAP,
  },
  iconSlot: {
    width: ICON_SLOT_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  iconSlotTop: {
    alignSelf: "flex-start",
    marginTop: 2,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  label: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 20,
  },
  sublabel: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  helperText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 2,
  },
  statusText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  disabledContent: {
    opacity: 0.45,
  },
});

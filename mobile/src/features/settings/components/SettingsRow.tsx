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
  showDivider?: boolean;
}

interface SettingsActionRowProps extends BaseRowProps {
  onPress: () => void;
  trailing?: "chevron" | "external" | "none";
  accessibilityRole?: "button" | "link";
  accessibilityLabel?: string;
  labelColor?: string;
}

interface SettingsToggleRowProps extends BaseRowProps {
  value: boolean;
  onValueChange: (nextValue: boolean) => void;
  accessibilityLabel?: string;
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
  showDivider = false,
  onPress,
  trailing = "chevron",
  accessibilityRole = "button",
  accessibilityLabel,
  labelColor,
}: SettingsActionRowProps) {
  const theme = useSuryoyeTheme();

  return (
    <View>
      <RowDivider visible={showDivider} />
      <Pressable
        onPress={onPress}
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel ?? label}
        style={({ pressed }) => [
          styles.row,
          pressed ? { backgroundColor: theme.surface } : undefined,
        ]}
      >
        <View style={styles.iconSlot}>{icon}</View>
        <View style={styles.textCol}>
          <Text style={[styles.label, { color: labelColor ?? theme.textPrimary }]}>{label}</Text>
          {sublabel ? (
            <Text style={[styles.sublabel, { color: theme.textMuted }]}>{sublabel}</Text>
          ) : null}
        </View>
        {trailing === "chevron" ? <ChevronRight size={18} color={theme.textMuted} /> : null}
        {trailing === "external" ? <ExternalLink size={16} color={theme.textMuted} /> : null}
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
  showDivider = false,
  value,
  onValueChange,
  accessibilityLabel,
}: SettingsToggleRowProps) {
  const theme = useSuryoyeTheme();
  const isMultiline = Boolean(sublabel || helperText || noticeText);

  return (
    <View>
      <RowDivider visible={showDivider} />
      <View style={styles.row}>
        <View style={[styles.iconSlot, isMultiline ? styles.iconSlotTop : undefined]}>{icon}</View>
        <View style={styles.textCol}>
          <Text style={[styles.label, { color: theme.textPrimary }]}>{label}</Text>
          {sublabel ? (
            <Text style={[styles.sublabel, { color: theme.textMuted }]}>{sublabel}</Text>
          ) : null}
          {helperText ? (
            <Text style={[styles.helperText, { color: theme.textSecondary }]}>{helperText}</Text>
          ) : null}
          {noticeText ? (
            <Text style={[styles.helperText, { color: theme.terracottaText }]}>{noticeText}</Text>
          ) : null}
        </View>
        <Switch
          value={value}
          onValueChange={onValueChange}
          trackColor={{ false: theme.border, true: theme.primary }}
          thumbColor={theme.onPrimary}
          accessibilityLabel={accessibilityLabel ?? label}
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
});

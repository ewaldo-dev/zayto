import React, { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { ChevronRight, ExternalLink, Info } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

const ROW_PADDING_H = 16;
const ICON_SLOT_WIDTH = 28;
const ROW_GAP = 12;
const DIVIDER_INSET = ROW_PADDING_H + ICON_SLOT_WIDTH + ROW_GAP;

interface BaseRowProps {
  icon: ReactNode;
  label: string;
  sublabel?: string;
  statusText?: string;
  accessibilityHint?: string;
  showDivider?: boolean;
}

interface SettingsActionRowProps extends BaseRowProps {
  onPress: () => void;
  trailing?: "chevron" | "external" | "none";
  accessibilityRole?: "button" | "link";
  accessibilityLabel?: string;
  disabled?: boolean;
  emphasis?: "default" | "accent";
}

interface SettingsToggleRowProps extends BaseRowProps {
  metaText?: string;
  helperText?: string;
  noticeText?: string;
  onInfoPress?: () => void;
  infoAccessibilityLabel?: string;
  testID?: string;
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
  disabled = false,
  emphasis = "default",
}: SettingsActionRowProps) {
  const theme = useSuryoyeTheme();
  const isAccent = emphasis === "accent" && !disabled;
  const resolvedLabelColor = disabled
    ? theme.disabledText
    : isAccent
      ? theme.primaryText
      : theme.textPrimary;
  const resolvedSublabelColor = disabled
    ? theme.disabledText
    : isAccent
      ? theme.textSecondary
      : theme.textMuted;
  const trailingColor = disabled
    ? theme.disabledText
    : isAccent
      ? theme.primaryText
      : theme.textMuted;
  const resolvedAccessibilityLabel =
    accessibilityLabel ?? (sublabel ? `${label}. ${sublabel}` : label);

  return (
    <View>
      <RowDivider visible={showDivider} />
      <Pressable
        onPress={
          disabled
            ? undefined
            : () => {
                triggerSelectionHaptic();
                onPress();
              }
        }
        disabled={disabled}
        accessibilityRole={accessibilityRole}
        accessibilityLabel={resolvedAccessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={disabled ? { disabled: true } : undefined}
        style={({ pressed }) => [
          styles.row,
          !disabled && pressed ? { backgroundColor: theme.surface } : undefined,
        ]}
      >
        <View
          style={[
            styles.iconSlot,
            isAccent ? [styles.accentIconWrap, { backgroundColor: theme.primarySoft }] : undefined,
            isAccent && sublabel ? styles.iconSlotTop : undefined,
          ]}
        >
          {icon}
        </View>
        <View style={styles.textCol}>
          <Text
            style={[
              styles.label,
              isAccent ? styles.labelAccent : undefined,
              { color: resolvedLabelColor },
            ]}
          >
            {label}
          </Text>
          {sublabel ? (
            <Text style={[styles.sublabel, { color: resolvedSublabelColor }]}>{sublabel}</Text>
          ) : null}
          {statusText ? (
            <Text style={[styles.statusText, { color: theme.terracottaText }]}>{statusText}</Text>
          ) : null}
        </View>
        {trailing === "chevron" ? <ChevronRight size={18} color={trailingColor} /> : null}
        {trailing === "external" ? <ExternalLink size={16} color={trailingColor} /> : null}
      </Pressable>
    </View>
  );
}

/**
 * Toggle settings row with optional inline info trigger and title-aligned helper/meta lines.
 */
export function SettingsToggleRow({
  icon,
  label,
  sublabel,
  metaText,
  helperText,
  noticeText,
  statusText,
  onInfoPress,
  infoAccessibilityLabel,
  testID,
  showDivider = false,
  value,
  onValueChange,
  accessibilityLabel,
  accessibilityHint,
  disabled = false,
}: SettingsToggleRowProps) {
  const theme = useSuryoyeTheme();
  const hasBottomLayer = Boolean(metaText || helperText || noticeText || statusText);
  const labelColor = disabled ? theme.disabledText : theme.textPrimary;
  const sublabelColor = disabled ? theme.disabledText : theme.textMuted;
  const infoIconColor = disabled ? theme.disabledText : theme.textMuted;

  return (
    <View testID={testID}>
      <RowDivider visible={showDivider} />
      <View style={styles.toggleRow}>
        <View style={styles.toggleHeader}>
          <View style={styles.iconSlot}>{icon}</View>
          <View style={styles.textCol}>
            <View style={styles.labelRow}>
              <Text style={[styles.label, styles.labelShrink, { color: labelColor }]}>{label}</Text>
              {onInfoPress ? (
                <Pressable
                  onPress={() => {
                    if (disabled) return;
                    triggerSelectionHaptic();
                    onInfoPress();
                  }}
                  disabled={disabled}
                  hitSlop={{ top: 10, bottom: 10 }}
                  accessibilityRole="button"
                  accessibilityLabel={infoAccessibilityLabel ?? `Meer informatie over ${label}`}
                  accessibilityState={{ disabled }}
                  style={({ pressed }) => [
                    styles.infoBtn,
                    { opacity: pressed && !disabled ? 0.65 : 1 },
                  ]}
                >
                  <Info size={16} color={infoIconColor} />
                </Pressable>
              ) : null}
            </View>
            {sublabel ? (
              <Text style={[styles.sublabel, { color: sublabelColor }]}>{sublabel}</Text>
            ) : null}
          </View>
          <Switch
            value={value}
            onValueChange={disabled ? undefined : onValueChange}
            disabled={disabled}
            trackColor={{
              false: disabled ? theme.disabledSurface : theme.switchTrackOff,
              true: disabled ? theme.disabledSurface : theme.primary,
            }}
            thumbColor={disabled ? theme.disabledText : theme.onPrimary}
            accessibilityLabel={accessibilityLabel ?? label}
            accessibilityHint={accessibilityHint}
            accessibilityState={{ disabled }}
          />
        </View>
        {hasBottomLayer ? (
          <View style={styles.toggleBottom}>
            {metaText ? (
              <Text
                style={[
                  styles.metaText,
                  { color: disabled ? theme.disabledText : theme.textMuted },
                ]}
              >
                {metaText}
              </Text>
            ) : null}
            {helperText ? (
              <Text
                style={[
                  styles.helperText,
                  { color: disabled ? theme.disabledText : theme.textSecondary },
                ]}
              >
                {helperText}
              </Text>
            ) : null}
            {noticeText ? (
              <Text style={[styles.helperText, { color: theme.terracottaText }]}>{noticeText}</Text>
            ) : null}
            {statusText ? (
              <Text style={[styles.statusText, { color: theme.terracottaText }]}>{statusText}</Text>
            ) : null}
          </View>
        ) : null}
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
  toggleRow: {
    minHeight: 52,
    paddingHorizontal: ROW_PADDING_H,
    paddingVertical: 12,
    gap: 4,
  },
  toggleHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: ROW_GAP,
  },
  toggleBottom: {
    paddingLeft: ICON_SLOT_WIDTH + ROW_GAP,
    gap: 4,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: 6,
  },
  labelShrink: {
    flexShrink: 1,
  },
  infoBtn: {
    minWidth: 28,
    minHeight: 24,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  iconSlot: {
    width: ICON_SLOT_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  accentIconWrap: {
    height: ICON_SLOT_WIDTH,
    borderRadius: 8,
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
  labelAccent: {
    fontFamily: SURAYT_FONTS.latinBold,
  },
  sublabel: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  metaText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 16,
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
});

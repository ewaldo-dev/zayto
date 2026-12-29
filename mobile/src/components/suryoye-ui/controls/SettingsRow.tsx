import React, { ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { ChevronRight, ExternalLink } from "lucide-react-native";
import { triggerSelectionHaptic } from "@/core/utils/hapticsUtils";
import { useSuryoyeTheme } from "@/theme/colors";
import { SURAYT_FONTS } from "@/theme/typography";

const ROW_PADDING_H = 16;
const ICON_SLOT_WIDTH = 28;
const ROW_GAP = 12;
const DIVIDER_INSET = ROW_PADDING_H + ICON_SLOT_WIDTH + ROW_GAP;

interface BaseRowProps {
  icon?: ReactNode;
  label: string;
  sublabel?: string;
  statusText?: string;
  accessibilityHint?: string;
  showDivider?: boolean;
}

export interface SettingsActionRowProps extends BaseRowProps {
  onPress: () => void;
  trailing?: "chevron" | "external" | "none";
  accessibilityRole?: "button" | "link";
  accessibilityLabel?: string;
  disabled?: boolean;
  emphasis?: "default" | "accent";
}

export interface SettingsToggleRowProps extends BaseRowProps {
  metaText?: string;
  helperText?: string;
  noticeText?: string;
  testID?: string;
  value: boolean;
  onValueChange: (nextValue: boolean) => void;
  accessibilityLabel?: string;
  disabled?: boolean;
}

function RowDivider({ hasIcon }: { hasIcon: boolean }) {
  const theme = useSuryoyeTheme();
  const marginLeft = hasIcon ? DIVIDER_INSET : ROW_PADDING_H;
  return <View style={[styles.divider, { marginLeft, backgroundColor: theme.border }]} />;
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
      {showDivider ? <RowDivider hasIcon={Boolean(icon)} /> : null}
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
        {icon ? (
          <View
            style={[
              styles.iconSlot,
              isAccent
                ? [styles.accentIconWrap, { backgroundColor: theme.primarySoft }]
                : undefined,
              isAccent && sublabel ? styles.iconSlotTop : undefined,
            ]}
          >
            {icon}
          </View>
        ) : null}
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
 * Toggle settings row with a minimum 52dp tap target. The whole header is the switch; the native
 * `Switch` only shows the state. Helper, meta, and notice lines stay outside the pressable so
 * screen readers announce them on their own.
 */
export function SettingsToggleRow({
  icon,
  label,
  sublabel,
  metaText,
  helperText,
  noticeText,
  statusText,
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
  const metaColor = disabled ? theme.disabledText : theme.textMuted;
  const helperColor = disabled ? theme.disabledText : theme.textSecondary;

  const isWeb = Platform.OS === "web";

  const handleToggle = () => {
    if (disabled) return;
    triggerSelectionHaptic();
    onValueChange(!value);
  };

  return (
    <View>
      {showDivider ? <RowDivider hasIcon={Boolean(icon)} /> : null}
      <Pressable
        testID={testID}
        onPress={handleToggle}
        // React Native Web only maps Enter to a press; a switch must also react to the spacebar.
        onKeyDown={
          isWeb
            ? (event) => {
                if (event.nativeEvent.key !== " ") return;
                event.preventDefault();
                handleToggle();
              }
            : undefined
        }
        disabled={disabled}
        accessibilityRole="switch"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={accessibilityHint ?? sublabel}
        // Not `accessibilityState`: React Native Web drops it, while both platforms map this.
        aria-checked={value}
        style={({ pressed }) => [
          styles.row,
          hasBottomLayer ? styles.rowAboveBottomLayer : undefined,
          !disabled && pressed ? { backgroundColor: theme.surface } : undefined,
        ]}
      >
        {icon ? <View style={styles.iconSlot}>{icon}</View> : null}
        <View style={styles.textCol}>
          <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
          {sublabel ? (
            <Text style={[styles.sublabel, { color: sublabelColor }]}>{sublabel}</Text>
          ) : null}
        </View>
        {/* On a wrapper, because Android can ignore pointerEvents on the native Switch itself. */}
        <View
          pointerEvents="none"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          aria-hidden
        >
          <Switch
            value={value}
            // Web renders a controlled checkbox, which needs a handler even though it gets no taps.
            onValueChange={isWeb ? handleToggle : undefined}
            focusable={isWeb ? false : undefined}
            disabled={disabled}
            trackColor={{
              false: disabled ? theme.disabledSurface : theme.switchTrackOff,
              true: disabled ? theme.disabledSurface : theme.primary,
            }}
            thumbColor={disabled ? theme.disabledText : theme.onPrimary}
          />
        </View>
      </Pressable>
      {hasBottomLayer ? (
        <View style={[styles.bottomLayer, icon ? styles.bottomLayerWithIcon : undefined]}>
          {metaText ? (
            <Text style={[styles.metaText, { color: metaColor }]}>{metaText}</Text>
          ) : null}
          {helperText ? (
            <Text style={[styles.helperText, { color: helperColor }]}>{helperText}</Text>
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
  );
}

const styles = StyleSheet.create({
  divider: {
    height: 1,
  },
  row: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: ROW_PADDING_H,
    paddingVertical: 12,
    gap: ROW_GAP,
  },
  rowAboveBottomLayer: {
    paddingBottom: 4,
  },
  bottomLayer: {
    paddingHorizontal: ROW_PADDING_H,
    paddingBottom: 12,
    gap: 4,
  },
  bottomLayerWithIcon: {
    paddingLeft: DIVIDER_INSET,
  },
  iconSlot: {
    minWidth: ICON_SLOT_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  accentIconWrap: {
    width: ICON_SLOT_WIDTH,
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

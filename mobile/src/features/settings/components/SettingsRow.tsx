import React, { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { ChevronRight, ExternalLink } from "lucide-react-native";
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
 * Toggle settings row with optional full-width info trigger and title-aligned helper/meta lines.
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
  const metaColor = disabled ? theme.disabledText : theme.textMuted;
  const helperColor = disabled ? theme.disabledText : theme.textSecondary;
  const infoLinkColor = disabled ? theme.disabledText : theme.primaryText;

  const switchControl = (
    <Switch
      value={value}
      onValueChange={(nextValue) => {
        if (disabled) return;
        onValueChange(nextValue);
      }}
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
  );

  if (onInfoPress) {
    const resolvedInfoAccessibilityLabel = [
      label,
      sublabel,
      metaText,
      helperText,
      noticeText,
      statusText,
      infoAccessibilityLabel ?? "Hoe werkt dit? Tik voor uitleg",
    ]
      .filter((part): part is string => Boolean(part && part.trim()))
      .map((part) => part.trim().replace(/\.+$/, ""))
      .filter(Boolean)
      .join(". ");

    return (
      <View testID={testID}>
        <RowDivider visible={showDivider} />
        <View style={styles.toggleInfoRow}>
          <Pressable
            onPress={
              disabled
                ? undefined
                : () => {
                    triggerSelectionHaptic();
                    onInfoPress();
                  }
            }
            disabled={disabled}
            accessible
            accessibilityRole="button"
            accessibilityLabel={resolvedInfoAccessibilityLabel}
            accessibilityState={{ disabled }}
            style={({ pressed }) => [
              styles.toggleInfoTrigger,
              !disabled && pressed ? { backgroundColor: theme.pressTint } : undefined,
            ]}
          >
            <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <View style={styles.toggleInfoHeader}>
                <View style={[styles.iconSlot, styles.iconSlotTop]}>{icon}</View>
                <View style={styles.toggleInfoTitleCol}>
                  <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
                </View>
              </View>
              <View style={styles.toggleInfoBottom}>
                {sublabel ? (
                  <Text style={[styles.sublabel, { color: sublabelColor }]}>{sublabel}</Text>
                ) : null}
                {metaText ? (
                  <Text style={[styles.metaText, { color: metaColor }]}>{metaText}</Text>
                ) : null}
                {helperText ? (
                  <Text style={[styles.helperText, { color: helperColor }]}>{helperText}</Text>
                ) : null}
                {noticeText ? (
                  <Text style={[styles.helperText, { color: theme.terracottaText }]}>
                    {noticeText}
                  </Text>
                ) : null}
                {statusText ? (
                  <Text style={[styles.statusText, { color: theme.terracottaText }]}>
                    {statusText}
                  </Text>
                ) : null}
                <View style={styles.infoLinkRow}>
                  <Text style={[styles.infoLinkText, { color: infoLinkColor }]}>
                    Hoe werkt dit?
                  </Text>
                  <ChevronRight size={13} color={infoLinkColor} />
                </View>
              </View>
            </View>
          </Pressable>
          <View style={styles.switchWrap}>{switchControl}</View>
        </View>
      </View>
    );
  }

  return (
    <View testID={testID}>
      <RowDivider visible={showDivider} />
      <View style={styles.toggleRow}>
        <View style={styles.toggleHeader}>
          <View style={styles.iconSlot}>{icon}</View>
          <View style={styles.textCol}>
            <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
            {sublabel ? (
              <Text style={[styles.sublabel, { color: sublabelColor }]}>{sublabel}</Text>
            ) : null}
          </View>
          {switchControl}
        </View>
        {hasBottomLayer ? (
          <View style={styles.toggleBottom}>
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
  toggleInfoRow: {
    position: "relative",
  },
  toggleInfoTrigger: {
    width: "100%",
    minHeight: 44,
    paddingHorizontal: ROW_PADDING_H,
    paddingVertical: 12,
  },
  toggleInfoHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: ROW_GAP,
    paddingRight: 72,
  },
  toggleInfoTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  toggleInfoBottom: {
    paddingLeft: DIVIDER_INSET - ROW_PADDING_H,
    marginTop: 2,
    gap: 2,
  },
  infoLinkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    marginTop: 4,
  },
  infoLinkText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 16,
    flexShrink: 1,
  },
  switchWrap: {
    position: "absolute",
    top: 6,
    right: ROW_PADDING_H,
    minHeight: 44,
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

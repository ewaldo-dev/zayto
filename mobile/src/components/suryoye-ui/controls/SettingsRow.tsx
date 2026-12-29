import React, { Children, ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { ChevronRight, ExternalLink } from "lucide-react-native";
import { triggerSelectionHaptic } from "@/core/utils/hapticsUtils";
import { useSuryoyeTheme } from "@/theme/colors";
import { SURAYT_FONTS } from "@/theme/typography";

const ROW_PADDING_H = 16;
const ICON_SLOT_WIDTH = 28;
const ROW_GAP = 12;

interface BaseRowProps {
  icon?: ReactNode;
  label: string;
  sublabel?: string;
  /** Warning below the row. Kept outside the pressable, so screen readers announce it apart. */
  alert?: string;
  disabled?: boolean;
}

export interface SettingsActionRowProps extends BaseRowProps {
  onPress: () => void;
  /** `external` leaves the app and is announced as a link. */
  trailing?: "chevron" | "external" | "none";
}

export interface SettingsToggleRowProps extends BaseRowProps {
  /** Neutral extra line below the row, such as the last saved time. */
  note?: string;
  testID?: string;
  value: boolean;
  onValueChange: (nextValue: boolean) => void;
}

export interface SettingsTextRowProps {
  label: string;
  sublabel: string;
}

/**
 * Stacks settings rows with a divider between them. Leave a row out in the parent
 * (`{isWeb ? null : <Row />}`): a row component that returns `null` itself still counts as a
 * child here and leaves a stray divider.
 */
export function SettingsRowGroup({ children }: { children: ReactNode }) {
  const theme = useSuryoyeTheme();
  return Children.toArray(children).map((row, index) => (
    <View key={React.isValidElement(row) ? row.key : index}>
      {index > 0 ? (
        <View
          testID="settings-row-divider"
          style={[styles.divider, { backgroundColor: theme.border }]}
        />
      ) : null}
      {row}
    </View>
  ));
}

interface RowBottomLayerProps {
  hasIcon: boolean;
  note?: string;
  alert?: string;
  disabled: boolean;
}

function RowBottomLayer({ hasIcon, note, alert, disabled }: RowBottomLayerProps) {
  const theme = useSuryoyeTheme();
  if (!note && !alert) return null;
  return (
    <View style={[styles.bottomLayer, hasIcon ? styles.bottomLayerWithIcon : undefined]}>
      {note ? (
        <Text
          style={[
            styles.bottomText,
            { color: disabled ? theme.disabledText : theme.textSecondary },
          ]}
        >
          {note}
        </Text>
      ) : null}
      {alert ? (
        <Text style={[styles.bottomText, { color: theme.terracottaText }]}>{alert}</Text>
      ) : null}
    </View>
  );
}

/** Read-only settings row for a fact without an action, with a selectable label. */
export function SettingsTextRow({ label, sublabel }: SettingsTextRowProps) {
  const theme = useSuryoyeTheme();
  return (
    <View style={styles.row}>
      <View style={styles.textCol}>
        <Text selectable style={[styles.label, { color: theme.textSecondary }]}>
          {label}
        </Text>
        <Text style={[styles.sublabel, { color: theme.textMuted }]}>{sublabel}</Text>
      </View>
    </View>
  );
}

/** Interactive settings row with a minimum 52dp tap target. */
export function SettingsActionRow({
  icon,
  label,
  sublabel,
  alert,
  onPress,
  trailing = "chevron",
  disabled = false,
}: SettingsActionRowProps) {
  const theme = useSuryoyeTheme();
  const labelColor = disabled ? theme.disabledText : theme.textPrimary;
  const mutedColor = disabled ? theme.disabledText : theme.textMuted;

  return (
    <View>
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
        accessibilityRole={trailing === "external" ? "link" : "button"}
        accessibilityLabel={sublabel ? `${label}. ${sublabel}` : label}
        accessibilityState={disabled ? { disabled: true } : undefined}
        style={({ pressed }) => [
          styles.row,
          alert ? styles.rowAboveBottomLayer : undefined,
          !disabled && pressed ? { backgroundColor: theme.surface } : undefined,
        ]}
      >
        {icon ? <View style={styles.iconSlot}>{icon}</View> : null}
        <View style={styles.textCol}>
          <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
          {sublabel ? (
            <Text style={[styles.sublabel, { color: mutedColor }]}>{sublabel}</Text>
          ) : null}
        </View>
        {trailing === "chevron" ? <ChevronRight size={18} color={mutedColor} /> : null}
        {trailing === "external" ? <ExternalLink size={16} color={mutedColor} /> : null}
      </Pressable>
      <RowBottomLayer hasIcon={Boolean(icon)} alert={alert} disabled={disabled} />
    </View>
  );
}

/**
 * Toggle settings row with a minimum 52dp tap target. The whole header is the switch; the native
 * `Switch` only shows the state. The note and alert stay outside the pressable so
 * screen readers announce them on their own.
 */
export function SettingsToggleRow({
  icon,
  label,
  sublabel,
  note,
  alert,
  testID,
  value,
  onValueChange,
  disabled = false,
}: SettingsToggleRowProps) {
  const theme = useSuryoyeTheme();
  const labelColor = disabled ? theme.disabledText : theme.textPrimary;
  const sublabelColor = disabled ? theme.disabledText : theme.textMuted;

  const isWeb = Platform.OS === "web";

  const handleToggle = () => {
    if (disabled) return;
    triggerSelectionHaptic();
    onValueChange(!value);
  };

  return (
    <View>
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
        accessibilityLabel={label}
        accessibilityHint={sublabel}
        // Not `accessibilityState`: React Native Web drops it, while both platforms map this.
        aria-checked={value}
        style={({ pressed }) => [
          styles.row,
          note || alert ? styles.rowAboveBottomLayer : undefined,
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
      <RowBottomLayer hasIcon={Boolean(icon)} note={note} alert={alert} disabled={disabled} />
    </View>
  );
}

const styles = StyleSheet.create({
  divider: {
    height: 1,
    marginLeft: ROW_PADDING_H,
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
    paddingLeft: ROW_PADDING_H + ICON_SLOT_WIDTH + ROW_GAP,
  },
  iconSlot: {
    minWidth: ICON_SLOT_WIDTH,
    alignItems: "center",
    justifyContent: "center",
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
  bottomText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
});

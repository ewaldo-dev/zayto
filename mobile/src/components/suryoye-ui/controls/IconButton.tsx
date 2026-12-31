import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { triggerSelectionHaptic } from "@/core/utils/hapticsUtils";
import { useSuryoyeTheme } from "@/theme/colors";
import { RADII } from "@/theme/tokens";
import { SURAYT_FONTS } from "@/theme/typography";

export interface IconButtonProps {
  icon: React.ReactNode;
  /** Short text beside the icon; the button then grows with it. */
  label?: string;
  onPress: () => void;
  accessibilityLabel: string;
  /** Only for a button that opens and closes something. */
  expanded?: boolean;
  /** Marks that something behind the button differs from the default. */
  showDot?: boolean;
  testID?: string;
}

/** Makes the 44dp button a 48dp target. */
const HIT_SLOP = { top: 2, bottom: 2, left: 2, right: 2 } as const;

/** Shared square icon button beside a field or a row of chips, with the selection haptic. */
export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  label,
  onPress,
  accessibilityLabel,
  expanded,
  showDot = false,
  testID,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <Pressable
      testID={testID}
      onPress={() => {
        triggerSelectionHaptic();
        onPress();
      }}
      hitSlop={HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      // Without this check TalkBack would call every button collapsed.
      accessibilityState={expanded !== undefined ? { expanded } : undefined}
      style={({ pressed }) => [
        styles.button,
        label ? styles.withLabel : styles.square,
        {
          backgroundColor: expanded ? theme.primarySoft : theme.surfaceElevated,
          borderColor: expanded || showDot ? theme.primaryIndicator : theme.inputBorder,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {icon}
      {label ? <Text style={[styles.label, { color: theme.primaryText }]}>{label}</Text> : null}
      {showDot ? <View style={[styles.dot, { backgroundColor: theme.primaryIndicator }]} /> : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: RADII.inner,
    borderWidth: 1.5,
    flexShrink: 0,
  },
  square: {
    width: 44,
    height: 44,
  },
  withLabel: {
    minWidth: 52,
    minHeight: 44,
    paddingHorizontal: 10,
  },
  label: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  dot: {
    position: "absolute",
    top: 7,
    right: 7,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});

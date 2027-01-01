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
  /** Square beside fields/chips (default) or round in tab utility bars. */
  shape?: "square" | "round";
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
/** Makes the round 36dp button a 44dp target. */
const ROUND_HIT_SLOP = { top: 4, bottom: 4, left: 4, right: 4 } as const;

/** Shared icon button (square beside fields/chips or round in tab headers), with the selection haptic. */
export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  label,
  shape = "square",
  onPress,
  accessibilityLabel,
  expanded,
  showDot = false,
  testID,
}) => {
  const theme = useSuryoyeTheme();
  const isRound = shape === "round" && !label;

  return (
    <Pressable
      testID={testID}
      onPress={() => {
        triggerSelectionHaptic();
        onPress();
      }}
      hitSlop={isRound ? ROUND_HIT_SLOP : HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      // Without this check TalkBack would call every button collapsed.
      accessibilityState={expanded !== undefined ? { expanded } : undefined}
      style={({ pressed }) => [
        styles.button,
        label ? styles.withLabel : isRound ? styles.round : styles.square,
        {
          backgroundColor: expanded
            ? theme.primarySoft
            : isRound
              ? theme.surface
              : theme.surfaceElevated,
          borderColor:
            expanded || showDot
              ? theme.primaryIndicator
              : isRound
                ? theme.border
                : theme.inputBorder,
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
  round: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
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

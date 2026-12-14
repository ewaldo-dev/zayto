import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { RotateCcw } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface WritingActionBarProps {
  hasInk: boolean;
  primaryLabel: string;
  primaryDisabled: boolean;
  primaryTone: "primary" | "success";
  onReset: () => void;
  onPrimaryPress: () => void;
}

/**
 * Shared bottom thumb-zone action bar for Serto writing screens (Wis + primary CTA).
 */
export const WritingActionBar: React.FC<WritingActionBarProps> = ({
  hasInk,
  primaryLabel,
  primaryDisabled,
  primaryTone,
  onReset,
  onPrimaryPress,
}) => {
  const theme = useSuryoyeTheme();
  const activeBg = primaryTone === "success" ? theme.success : theme.primary;

  return (
    <View style={[styles.outerBorder, { borderTopColor: theme.border }]}>
      <View style={styles.innerRow}>
        <Pressable
          onPress={onReset}
          disabled={!hasInk}
          accessibilityRole="button"
          accessibilityLabel="Wissen"
          style={[
            styles.secondaryBtn,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: hasInk ? 1 : 0.45,
            },
          ]}
        >
          <RotateCcw size={18} color={theme.textPrimary} />
          <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]}>Wis</Text>
        </Pressable>

        <Pressable
          onPress={onPrimaryPress}
          disabled={primaryDisabled}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: primaryDisabled ? theme.archStroke : activeBg,
              opacity: pressed ? 0.88 : 1,
            },
          ]}
        >
          <Text style={styles.primaryBtnText}>{primaryLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerBorder: {
    borderTopWidth: 1,
  },
  innerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    width: "100%",
    maxWidth: 660,
    alignSelf: "center",
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  primaryBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 14,
  },
  primaryBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    color: "#FFFFFF",
  },
});

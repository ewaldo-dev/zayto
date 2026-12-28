import React from "react";
import { StyleSheet, View } from "react-native";
import { RotateCcw } from "lucide-react-native";
import { SuryoyeButton } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";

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

  return (
    <View style={[styles.outerBorder, { borderTopColor: theme.border }]}>
      <View style={styles.innerRow}>
        <SuryoyeButton
          label="Wis"
          variant="secondary"
          disabled={!hasInk}
          accessibilityLabel="Wissen"
          icon={<RotateCcw size={18} color={hasInk ? theme.textPrimary : theme.disabledText} />}
          onPress={onReset}
          style={styles.secondaryBtn}
          labelStyle={styles.secondaryBtnText}
        />

        <SuryoyeButton
          label={primaryLabel}
          variant={primaryTone === "success" ? "growth" : "primary"}
          disabled={primaryDisabled}
          onPress={onPrimaryPress}
          style={styles.primaryBtn}
        />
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
    paddingHorizontal: 14,
  },
  secondaryBtnText: {
    fontSize: 13,
  },
  primaryBtn: {
    flex: 1,
  },
});

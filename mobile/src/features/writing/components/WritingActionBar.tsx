import React from "react";
import { StyleSheet, View } from "react-native";
import { RotateCcw } from "lucide-react-native";
import { BottomDock, SuryoyeButton } from "@suryoye-ui";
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
    <BottomDock>
      <View style={styles.row}>
        <SuryoyeButton
          label="Wis"
          variant="secondary"
          size="sm"
          disabled={!hasInk}
          accessibilityLabel="Wissen"
          icon={<RotateCcw size={18} color={hasInk ? theme.textPrimary : theme.disabledText} />}
          onPress={onReset}
        />

        <SuryoyeButton
          label={primaryLabel}
          variant={primaryTone === "success" ? "growth" : "primary"}
          size="sm"
          disabled={primaryDisabled}
          onPress={onPrimaryPress}
          style={styles.primaryBtn}
        />
      </View>
    </BottomDock>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  primaryBtn: {
    flex: 1,
  },
});

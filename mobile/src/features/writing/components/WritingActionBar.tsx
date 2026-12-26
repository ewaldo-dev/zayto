import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { RotateCcw } from "lucide-react-native";
import { SuryoyeButton } from "../../../components/suryoye-ui/SuryoyeButton";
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

  return (
    <View style={[styles.outerBorder, { borderTopColor: theme.border }]}>
      <View style={styles.innerRow}>
        <Pressable
          onPress={onReset}
          disabled={!hasInk}
          accessibilityRole="button"
          accessibilityLabel="Wissen"
          accessibilityState={{ disabled: !hasInk }}
          style={[
            styles.secondaryBtn,
            {
              backgroundColor: hasInk ? theme.surfaceElevated : theme.disabledSurface,
              borderColor: theme.border,
            },
          ]}
        >
          <RotateCcw size={18} color={hasInk ? theme.textPrimary : theme.disabledText} />
          <Text
            style={[
              styles.secondaryBtnText,
              { color: hasInk ? theme.textPrimary : theme.disabledText },
            ]}
          >
            Wis
          </Text>
        </Pressable>

        <SuryoyeButton
          label={primaryLabel}
          variant={primaryTone === "success" ? "growth" : "primary"}
          haptic="none"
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
  },
});

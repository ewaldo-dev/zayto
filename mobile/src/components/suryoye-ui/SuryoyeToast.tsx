import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { CARD_SHADOW, RADII } from "../../theme/tokens";
import { SURAYT_FONTS } from "../../theme/typography";

interface SuryoyeToastProps {
  message: string;
  visible: boolean;
  bottomOffset?: number;
}

/**
 * Compact espresso pill toast floating cleanly above the bottom tab bar.
 */
export const SuryoyeToast: React.FC<SuryoyeToastProps> = ({
  message,
  visible,
  bottomOffset = 84,
}) => {
  const theme = useSuryoyeTheme();
  if (!visible || !message) return null;

  return (
    <View style={[styles.container, { bottom: bottomOffset }]} pointerEvents="none">
      <View style={[styles.pill, { backgroundColor: theme.toastSurface }]}>
        <Text style={[styles.text, { color: theme.toastText }]}>{message}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 16,
    right: 16,
    alignItems: "center",
    zIndex: 50,
  },
  pill: {
    ...CARD_SHADOW,
    maxWidth: 420,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  text: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
});

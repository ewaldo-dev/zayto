import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSuryoyeTheme } from "@/theme/colors";

/** Android's button bar is 48dp; the gesture bar stays well below this and adapts its own color. */
const BUTTON_NAVIGATION_MIN_INSET = 32;

/**
 * The app theme draws dark Android system buttons and a modal cannot change that from JS, so the
 * area behind them stays light on a dark screen. The buttons sit at a side in landscape.
 */
export const NavigationBarStrip: React.FC<{ testID: string }> = ({ testID }) => {
  const theme = useSuryoyeTheme();
  const { bottom, left, right } = useSafeAreaInsets();
  if (Platform.OS !== "android") return null;

  const placement =
    bottom > BUTTON_NAVIGATION_MIN_INSET
      ? { bottom: 0, left: 0, right: 0, height: bottom }
      : right > BUTTON_NAVIGATION_MIN_INSET
        ? { top: 0, bottom: 0, right: 0, width: right }
        : left > BUTTON_NAVIGATION_MIN_INSET
          ? { top: 0, bottom: 0, left: 0, width: left }
          : null;
  if (!placement) return null;

  return (
    <View
      testID={testID}
      pointerEvents="none"
      style={[styles.strip, placement, { backgroundColor: theme.onSolid }]}
    />
  );
};

const styles = StyleSheet.create({
  strip: { position: "absolute" },
});

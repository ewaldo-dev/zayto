import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { ComponentType } from "react";
import { useSuryoyeTheme } from "@/theme/colors";
import { SURAYT_FONTS } from "@/theme/typography";

export interface StatusLineProps {
  /** A Lucide icon, or an own drawing such as `StreakTwigIcon` that brings its own colors. */
  icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  text: string;
  /** Olive when reached, saffron while it is still open. */
  reached: boolean;
}

/** One centered line under a result, such as today's streak or the daily goal. */
export function StatusLine({ icon: Icon, text, reached }: StatusLineProps) {
  const theme = useSuryoyeTheme();
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.row}>
      <Icon
        size={Math.round(14 * fontScale)}
        color={reached ? theme.oliveText : theme.saffronText}
        strokeWidth={2.2}
      />
      <Text
        style={[
          styles.text,
          // Enlarged text wraps, and centered lines would leave the icon floating far away.
          { color: theme.textSecondary, textAlign: fontScale > 1.3 ? "left" : "center" },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 4,
  },
  /** No fixed line height: with enlarged text Android would cut off the descenders. */
  text: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    flexShrink: 1,
  },
});

import React from "react";
import { StyleSheet, View } from "react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { centeredContentStyle } from "@/theme/layout";

export interface BottomDockProps {
  children: React.ReactNode;
  tone?: "background" | "elevated";
  /** Bottom safe-area inset, only for screens whose container does not already pad it. */
  bottomInset?: number;
}

/**
 * Shared shell of a fixed bottom action bar: hairline top border, safe-area aware padding,
 * and a centered content column. A plain view without hooks into the keyboard or position,
 * so screens keep owning their keyboard lift.
 */
export const BottomDock: React.FC<BottomDockProps> = ({
  children,
  tone = "background",
  bottomInset = 0,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View
      testID="bottom-dock"
      style={[
        styles.dock,
        {
          backgroundColor: tone === "elevated" ? theme.surfaceElevated : theme.background,
          borderTopColor: theme.border,
          paddingBottom: Math.max(bottomInset + 10, 14),
        },
      ]}
    >
      <View style={styles.inner}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  dock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  inner: {
    ...centeredContentStyle,
    gap: 10,
  },
});

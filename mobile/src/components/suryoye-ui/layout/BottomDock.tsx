import React from "react";
import { StyleSheet, View } from "react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { centeredContentStyle } from "@/theme/layout";

export interface BottomDockProps {
  children: React.ReactNode;
  tone?: "background" | "elevated";
  /** Bottom safe-area inset, only for screens whose container does not already pad it. */
  bottomInset?: number;
  testID?: string;
}

/**
 * Shared shell of a fixed bottom action bar: hairline top border, safe-area aware padding,
 * and a centered content column. Place it outside `centeredContentStyle` containers, otherwise
 * the bar itself stops at the content width on tablets. A plain view without hooks into the keyboard or position,
 * so screens keep owning their keyboard lift.
 */
export const BottomDock: React.FC<BottomDockProps> = ({
  children,
  tone = "background",
  bottomInset = 0,
  testID,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View
      testID={testID}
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

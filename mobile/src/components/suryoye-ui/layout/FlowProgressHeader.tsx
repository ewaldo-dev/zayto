import React from "react";
import { type AccessibilityValue, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { COMPACT_HEIGHT_BREAKPOINT } from "@/theme/layout";
import { SmoothProgressBar } from "../display/SmoothProgressBar";

export interface FlowProgressHeaderProps {
  /** Leave out for a flow of one screen: the row keeps its height without a bar. */
  progressPct?: number;
  accessibilityLabel?: string;
  accessibilityValue?: AccessibilityValue;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
}

/**
 * Top row of a flow of full screens, with the bar on the same spot whether or not a screen has
 * actions beside it. Shared by onboarding and the screens after the first lesson.
 */
export const FlowProgressHeader: React.FC<FlowProgressHeaderProps> = ({
  progressPct,
  accessibilityLabel,
  accessibilityValue,
  leading,
  trailing,
}) => {
  const theme = useSuryoyeTheme();
  const { height } = useWindowDimensions();

  return (
    <View
      testID="flow-progress-header"
      style={[styles.row, height < COMPACT_HEIGHT_BREAKPOINT && styles.rowCompact]}
    >
      <View style={styles.leading}>{leading}</View>
      {progressPct === undefined ? null : (
        <View style={styles.center}>
          <SmoothProgressBar
            fullWidth
            progressPct={progressPct}
            trackColor={theme.borderStrong}
            fillColor={theme.primaryIndicator}
            height={6}
            accessibilityLabel={accessibilityLabel}
            accessibilityValue={accessibilityValue}
            style={styles.bar}
          />
        </View>
      )}
      <View style={styles.trailing}>{trailing}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 8,
    gap: 8,
  },
  rowCompact: { paddingTop: 8, paddingBottom: 4 },
  /** The height of a touch target, so the bar stays put when a screen has no action. */
  leading: { width: 88, minHeight: 44, alignItems: "flex-start", flexShrink: 0 },
  trailing: { width: 88, minHeight: 44, alignItems: "flex-end", flexShrink: 0 },
  center: { flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center" },
  bar: { maxWidth: 168 },
});

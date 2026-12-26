import React from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { RADII, TABULAR_NUMS } from "../../theme/tokens";
import { SURAYT_FONTS } from "../../theme/typography";

export type SummaryStatTone = "olive" | "primary" | "saffron" | "neutral";

export interface SummaryStatTileProps {
  value: string | number;
  label: string;
  tone?: SummaryStatTone;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared KPI stat tile for session summary rows.
 * Groups value and label for screen readers, keeps numerals on one line with tabular figures,
 * and allows labels to wrap cleanly on 320px screens.
 */
export const SummaryStatTile: React.FC<SummaryStatTileProps> = ({
  value,
  label,
  tone = "neutral",
  compact = false,
  style,
}) => {
  const theme = useSuryoyeTheme();

  const valueColor =
    tone === "olive"
      ? theme.oliveText
      : tone === "primary"
        ? theme.primaryText
        : tone === "saffron"
          ? theme.saffronText
          : theme.textPrimary;

  return (
    <View
      accessible
      style={[
        styles.tile,
        compact ? styles.tileCompact : styles.tileRegular,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.border,
        },
        style,
      ]}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        style={[
          styles.value,
          compact ? styles.valueCompact : styles.valueRegular,
          { color: valueColor },
        ]}
      >
        {value}
      </Text>
      <Text
        style={[
          styles.label,
          compact ? styles.labelCompact : styles.labelRegular,
          { color: theme.textSecondary },
        ]}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 0,
    borderRadius: RADII.inner,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  tileRegular: {
    paddingVertical: 15,
  },
  tileCompact: {
    paddingVertical: 14,
  },
  value: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontVariant: [...TABULAR_NUMS],
    textAlign: "center",
  },
  valueRegular: {
    fontSize: 22,
  },
  valueCompact: {
    fontSize: 18,
  },
  label: {
    fontFamily: SURAYT_FONTS.latinRegular,
    textAlign: "center",
    marginTop: 2,
  },
  labelRegular: {
    fontSize: 12,
  },
  labelCompact: {
    fontSize: 11,
  },
});

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";
import { MasteryInfoRow } from "./MasteryInfoSheet";

export interface MasteryLegendItem {
  key: string;
  label: string;
  fill: string;
  border?: string;
  count?: number;
}

/** Legend of a mastery picture, two items per row, with the way to the explanation below it. */
export const MasteryLegend: React.FC<{ items: readonly MasteryLegendItem[] }> = ({ items }) => {
  const theme = useSuryoyeTheme();
  return (
    <View>
      <View style={styles.items}>
        {items.map(({ key, label, fill, border, count }) => (
          <View key={key} testID={`legend-${key}`} style={styles.item}>
            <View
              testID="legend-dot"
              style={[
                styles.dot,
                { backgroundColor: fill },
                border ? { borderWidth: 1.5, borderColor: border } : undefined,
              ]}
            />
            {count === undefined ? null : (
              <Text style={[styles.count, { color: theme.textPrimary }]}>
                {count.toLocaleString("nl-NL")}
              </Text>
            )}
            <Text style={[styles.label, { color: theme.textSecondary }]}>{label}</Text>
          </View>
        ))}
      </View>
      <MasteryInfoRow />
    </View>
  );
};

const styles = StyleSheet.create({
  items: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 12,
    rowGap: 8,
  },
  item: {
    flexGrow: 1,
    minWidth: "40%",
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  count: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    fontVariant: [...TABULAR_NUMS],
  },
  label: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    flexShrink: 1,
  },
});

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { MasteryInfoRow } from "../../../components/shell/MasteryInfoSheet";
import { getMasteryLabelNl } from "../../../core/progress/masteryLabels";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface LegendItemProps {
  label: string;
  fill: string;
  border?: string;
}

const LegendItem: React.FC<LegendItemProps> = ({ label, fill, border }) => {
  const theme = useSuryoyeTheme();
  return (
    <View style={styles.item}>
      <View
        style={[
          styles.swatch,
          { backgroundColor: fill },
          border ? { borderWidth: 1.5, borderColor: border } : undefined,
        ]}
      />
      <Text style={[styles.label, { color: theme.textSecondary }]}>{label}</Text>
    </View>
  );
};

/** Legend of the letter mosaic. Its middle dot groups every learned step before mastery. */
export const InkMosaicLegend: React.FC<{ hasWeakItems: boolean }> = ({ hasWeakItems }) => {
  const theme = useSuryoyeTheme();
  return (
    <View>
      <View style={styles.row}>
        <LegendItem label={getMasteryLabelNl("mastered")} fill={theme.olive} />
        <LegendItem label="Geleerd, nog niet beheerst" fill={theme.saffronIndicator} />
        <LegendItem label={getMasteryLabelNl("new")} fill={theme.surface} border={theme.border} />
        {hasWeakItems && (
          <LegendItem label="Herhalen" fill={theme.saffronIndicator} border={theme.primary} />
        )}
      </View>
      <MasteryInfoRow />
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 12,
    rowGap: 8,
    paddingTop: 2,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    maxWidth: "100%",
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  label: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    flexShrink: 1,
  },
});

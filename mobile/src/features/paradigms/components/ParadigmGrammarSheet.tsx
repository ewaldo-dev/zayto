import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BottomSheet, Pill, SheetHeader, SurfaceCard } from "@suryoye-ui";
import type { SuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { ParadigmGrammarCard } from "../model/paradigmGrammarCards";

interface ParadigmGrammarSheetProps {
  visible: boolean;
  card: ParadigmGrammarCard;
  theme: SuryoyeTheme;
  onClose: () => void;
}

/**
 * Type B on-demand cheat sheet opened via "Bekijk patroon" during lesson questions
 * (never available in mixed closing checks or SRS turns).
 */
export const ParadigmGrammarSheet: React.FC<ParadigmGrammarSheetProps> = ({
  visible,
  card,
  theme,
  onClose,
}) => {
  if (!visible) return null;

  return (
    <BottomSheet
      testID="paradigm-grammar-sheet"
      visible
      onClose={onClose}
      scrollable
      header={
        <SheetHeader
          leading={<Pill label={card.surcofoRef} tone="neutral" size="xs" />}
          onClose={onClose}
        />
      }
    >
      <View style={styles.body}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>{card.titleNl}</Text>
        <Text style={[styles.summary, { color: theme.textSecondary }]}>{card.ruleSummaryNl}</Text>

        <View style={styles.chipsGrid}>
          {card.endingChips.map((chip) => (
            <SurfaceCard key={chip.labelNl} tone="surface" padding="sm" style={styles.chipCard}>
              <Text style={[styles.chipLabel, { color: theme.textMuted }]}>{chip.labelNl}</Text>
              <Text style={[styles.chipEnding, { color: theme.primaryText }]}>{chip.ending}</Text>
            </SurfaceCard>
          ))}
        </View>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  body: {
    gap: 12,
    paddingBottom: 12,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 17,
  },
  summary: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  chipsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chipCard: {
    minWidth: "46%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  chipLabel: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
  chipEnding: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
});

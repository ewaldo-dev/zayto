import React from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { ParadigmFormEntry } from "../../../core/db/repositories/ParadigmRepository";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import type { SuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import {
  formatParadigmPersonShortNl,
  type MissingParadigmSlot,
} from "../model/paradigmModel";

const SINGLE_COLUMN_WIDTH_BREAKPOINT = 340;
const SINGLE_COLUMN_FONT_SCALE = 1.25;

interface ParadigmFormGridProps {
  forms: ParadigmFormEntry[];
  missingSlots: MissingParadigmSlot[];
  selectedPerson: string | null;
  theme: SuryoyeTheme;
  onSelectPerson: (person: string) => void;
}

/**
 * Compact 2-column form selector (collapsing to 1 column on narrow screens or enlarged fonts)
 * with the active form highlighted and any missing slots shown as muted "Volgt nog" tiles.
 */
export const ParadigmFormGrid: React.FC<ParadigmFormGridProps> = ({
  forms,
  missingSlots,
  selectedPerson,
  theme,
  onSelectPerson,
}) => {
  const { width, fontScale } = useWindowDimensions();
  const singleColumn = width < SINGLE_COLUMN_WIDTH_BREAKPOINT || fontScale > SINGLE_COLUMN_FONT_SCALE;

  return (
    <View style={styles.grid}>
      {forms.map((form) => {
        const isSelected = form.person === selectedPerson;
        const shortLabel = formatParadigmPersonShortNl(form.person);

        return (
          <Pressable
            key={`${form.paradigmId}_${form.person}`}
            onPress={() => {
              if (!isSelected) {
                triggerSelectionHaptic();
                onSelectPerson(form.person);
              }
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`Kies vorm ${shortLabel}, ${form.suraytLat}`}
            style={({ pressed }) => [
              styles.tile,
              singleColumn ? styles.tileFull : styles.tileHalf,
              {
                backgroundColor: isSelected ? theme.primarySoft : theme.surfaceElevated,
                borderColor: isSelected ? theme.primaryIndicator : theme.border,
                borderWidth: isSelected ? 1.5 : 1,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.personLabel,
                { color: isSelected ? theme.primaryText : theme.textMuted },
              ]}
            >
              {shortLabel}
            </Text>
            <Text
              style={[
                styles.formLat,
                { color: isSelected ? theme.primaryText : theme.textPrimary },
              ]}
            >
              {form.suraytLat}
            </Text>
          </Pressable>
        );
      })}

      {missingSlots.map((slot) => (
        <View
          key={`missing_${slot.person}`}
          style={[
            styles.tile,
            singleColumn ? styles.tileFull : styles.tileHalf,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderWidth: 1,
            },
          ]}
        >
          <Text style={[styles.personLabel, { color: theme.textMuted }]}>{slot.labelNl}</Text>
          <Text style={[styles.pendingText, { color: theme.textMuted }]}>Volgt nog</Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tile: {
    minHeight: 52,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: "center",
    gap: 2,
  },
  tileHalf: {
    flexBasis: "47%",
    flexGrow: 1,
    minWidth: 0,
  },
  tileFull: {
    flexBasis: "100%",
    minWidth: 0,
  },
  personLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    lineHeight: 15,
  },
  formLat: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    lineHeight: 19,
  },
  pendingText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    fontStyle: "italic",
    lineHeight: 17,
  },
});

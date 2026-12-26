import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ArrowDownAZ, BookMarked } from "lucide-react-native";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
import { SheetHeader } from "../../../components/suryoye-ui/SheetHeader";
import { SheetOptionRow } from "../../../components/suryoye-ui/SheetRows";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { DictionaryFilter, DictionarySortMode } from "../dictionaryModel";

interface DictionaryOptionsSheetProps {
  visible: boolean;
  sortMode: DictionarySortMode;
  activeFilter: DictionaryFilter;
  learnedCount: number;
  onChangeSortMode: (mode: DictionarySortMode) => void;
  onChangeFilter: (filter: DictionaryFilter) => void;
  onClose: () => void;
}

/**
 * Compact bottom-sheet modal holding list ordering (Leerpad vs. A-Z)
 * and the optional learned-only filter (only shown once the learner has learned words).
 */
export const DictionaryOptionsSheet: React.FC<DictionaryOptionsSheetProps> = ({
  visible,
  sortMode,
  activeFilter,
  learnedCount,
  onChangeSortMode,
  onChangeFilter,
  onClose,
}) => {
  const theme = useSuryoyeTheme();

  const selectSort = (mode: DictionarySortMode) => {
    onClose();
    requestAnimationFrame(() => onChangeSortMode(mode));
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      scrollable
      minBottomPadding={28}
      header={<SheetHeader title="Lijstopties" closeVariant="plain" onClose={onClose} />}
    >
      <View style={styles.content}>
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>VOLGORDE</Text>
          <View style={styles.optionGroup}>
            <SheetOptionRow
              icon={
                <BookMarked
                  size={16}
                  color={sortMode === "curriculum" ? theme.primaryText : theme.textSecondary}
                />
              }
              title="Leerpad (per les)"
              subtitle="Huidige les bovenaan"
              selected={sortMode === "curriculum"}
              onPress={() => selectSort("curriculum")}
            />

            <SheetOptionRow
              icon={
                <ArrowDownAZ
                  size={16}
                  color={sortMode === "az_nl" ? theme.primaryText : theme.textSecondary}
                />
              }
              title="Alfabetisch: Nederlands"
              subtitle="Sorteer op Nederlandse beginletter"
              selected={sortMode === "az_nl"}
              onPress={() => selectSort("az_nl")}
            />

            <SheetOptionRow
              icon={
                <ArrowDownAZ
                  size={16}
                  color={sortMode === "az_surayt" ? theme.primaryText : theme.textSecondary}
                />
              }
              title="Alfabetisch: Surayt"
              subtitle="Sorteer op Latijnse Surayt-beginletter"
              selected={sortMode === "az_surayt"}
              onPress={() => selectSort("az_surayt")}
            />
          </View>
        </View>

        {learnedCount > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>FILTER</Text>
            <SheetOptionRow
              title={`Alleen geleerde woorden (${learnedCount})`}
              subtitle="Toon alleen woorden die je al geoefend hebt"
              selected={activeFilter === "learned"}
              onPress={() => {
                const nextFilter: DictionaryFilter = activeFilter === "learned" ? "all" : "learned";
                onClose();
                requestAnimationFrame(() => onChangeFilter(nextFilter));
              }}
            />
          </View>
        )}
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: 16,
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 0.8,
  },
  optionGroup: {
    gap: 8,
  },
});

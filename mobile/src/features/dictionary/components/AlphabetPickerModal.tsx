import React from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
import { SegmentedControl } from "../../../components/suryoye-ui/SegmentedControl";
import { SheetHeader } from "../../../components/suryoye-ui/SheetHeader";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { AlphabetIndexEntry, DictionarySortMode } from "../dictionaryModel";

interface AlphabetPickerModalProps {
  visible: boolean;
  items: AlphabetIndexEntry[];
  activeLetter: string | null;
  sortMode: "az_nl" | "az_surayt";
  onChangeSortMode: (mode: DictionarySortMode) => void;
  onSelectEntry: (entry: AlphabetIndexEntry) => void;
  onClose: () => void;
}

/**
 * Accessible A-Z quick-jump sheet with 48x48dp minimum touch targets and an
 * inline Dutch vs. Surayt sort language toggle.
 */
export const AlphabetPickerModal: React.FC<AlphabetPickerModalProps> = ({
  visible,
  items,
  activeLetter,
  sortMode,
  onChangeSortMode,
  onSelectEntry,
  onClose,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      ownBottomPadding
      maxHeight="78%"
      contentPaddingHorizontal={16}
      minBottomPadding={28}
      header={
        <SheetHeader
          title="Spring naar letter"
          subtitle={`Gesorteerd op ${sortMode === "az_nl" ? "Nederlands" : "Surayt (Latijn)"}`}
          closeVariant="plain"
          onClose={onClose}
        />
      }
    >
      {({ bottomPadding }) => (
        <>
          <SegmentedControl
            variant="track"
            size="sm"
            haptic="selection"
            options={[
              { value: "az_nl", label: "Nederlands" },
              { value: "az_surayt", label: "Surayt" },
            ]}
            value={sortMode}
            onChange={onChangeSortMode}
            style={styles.langToggleRow}
          />

          <ScrollView
            style={styles.gridScroll}
            contentContainerStyle={[styles.grid, { paddingBottom: Math.max(4, bottomPadding) }]}
            showsVerticalScrollIndicator
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {items.map((entry) => {
              const isSelected = activeLetter === entry.letter;
              return (
                <Pressable
                  key={entry.letter}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onClose();
                    requestAnimationFrame(() => onSelectEntry(entry));
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Spring naar ${entry.displayTitle}, ${entry.count} woorden`}
                  accessibilityState={{ selected: isSelected }}
                  style={({ pressed }) => [
                    styles.tile,
                    {
                      backgroundColor: isSelected ? theme.primary : theme.surface,
                      borderColor: isSelected ? theme.primary : theme.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.tileLetter,
                      { color: isSelected ? theme.onPrimary : theme.textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {entry.letter}
                  </Text>
                  <Text
                    style={[
                      styles.tileCount,
                      { color: isSelected ? theme.onPrimaryMuted : theme.textMuted },
                    ]}
                    numberOfLines={1}
                  >
                    {entry.count}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      )}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  langToggleRow: {
    marginBottom: 12,
  },
  gridScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingBottom: 4,
  },
  tile: {
    width: 52,
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  tileLetter: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
    lineHeight: 20,
  },
  tileCount: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 10,
    lineHeight: 13,
  },
});

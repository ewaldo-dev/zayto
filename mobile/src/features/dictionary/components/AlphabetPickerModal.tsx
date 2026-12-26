import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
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
          <View
            style={[
              styles.langToggleRow,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                onChangeSortMode("az_nl");
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: sortMode === "az_nl" }}
              style={[styles.langBtn, sortMode === "az_nl" && { backgroundColor: theme.primary }]}
            >
              <Text
                style={[
                  styles.langBtnText,
                  { color: sortMode === "az_nl" ? theme.onPrimary : theme.textSecondary },
                ]}
              >
                Nederlands
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                onChangeSortMode("az_surayt");
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: sortMode === "az_surayt" }}
              style={[
                styles.langBtn,
                sortMode === "az_surayt" && { backgroundColor: theme.primary },
              ]}
            >
              <Text
                style={[
                  styles.langBtnText,
                  { color: sortMode === "az_surayt" ? theme.onPrimary : theme.textSecondary },
                ]}
              >
                Surayt
              </Text>
            </Pressable>
          </View>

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
    flexDirection: "row",
    padding: 3,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
    marginBottom: 12,
  },
  langBtn: {
    flex: 1,
    flexDirection: "row",
    minHeight: 38,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 10,
  },
  langBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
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

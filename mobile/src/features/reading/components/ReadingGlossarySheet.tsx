import React, { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { BookOpen, Search, Volume2, X } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import type { ReadingGlossaryItem } from "../../../core/db/repositories";
import { suraytAudio } from "../../../engine/audio";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import {
  findOfflineAudioForGlossary,
  type OfflineWordAudioMatch,
} from "../model/readingTextModel";

interface ReadingGlossarySheetProps {
  visible: boolean;
  storyId: string;
  glossary: ReadingGlossaryItem[];
  selectedItem: ReadingGlossaryItem | null;
  activeParagraphNums: number[] | null;
  audioIndex: Map<string, OfflineWordAudioMatch>;
  onSelectItem: (item: ReadingGlossaryItem | null) => void;
  onClose: () => void;
}

/**
 * Dual-mode Fušoqe bottom sheet:
 * - Single-word popover when a learner taps a glossed word in the story (A1 + B3).
 * - Searchable story glossary drawer with optional current-paragraph filter (A3).
 */
export const ReadingGlossarySheet: React.FC<ReadingGlossarySheetProps> = ({
  visible,
  storyId,
  glossary,
  selectedItem,
  activeParagraphNums,
  audioIndex,
  onSelectItem,
  onClose,
}) => {
  const theme = useSuryoyeTheme();
  const [query, setQuery] = useState("");
  const [onlyCurrentParagraph, setOnlyCurrentParagraph] = useState(false);

  const activeSet = useMemo(
    () => (activeParagraphNums ? new Set(activeParagraphNums) : null),
    [activeParagraphNums]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return glossary.filter((item) => {
      if (onlyCurrentParagraph && activeSet && !activeSet.has(item.num)) {
        return false;
      }
      if (!q) return true;
      return (
        item.suraytLat.toLowerCase().includes(q) ||
        item.translationNl.toLowerCase().includes(q) ||
        item.suraytSerto.includes(q)
      );
    });
  }, [glossary, query, onlyCurrentParagraph, activeSet]);

  if (!visible) return null;

  const selectedAudio = selectedItem
    ? findOfflineAudioForGlossary(selectedItem, audioIndex)
    : null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.sheet,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View style={[styles.headerRow, { borderBottomColor: theme.border }]}>
            <View style={styles.headerTitleWrap}>
              <BookOpen size={16} color={theme.primary} />
              <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
                {selectedItem ? "Woordverklaring (Fušoqe)" : `Woordenlijst (${glossary.length})`}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Sluiten">
              <X size={20} color={theme.textSecondary} />
            </Pressable>
          </View>

          {selectedItem ? (
            <View style={styles.singleBody}>
              {Boolean(selectedItem.suraytSerto) && (
                <Text style={[styles.singleSerto, { color: theme.textPrimary }]}>
                  {padSertoText(selectedItem.suraytSerto)}
                </Text>
              )}
              <Text style={[styles.singleLat, { color: theme.primary }]}>
                {selectedItem.suraytLat}
              </Text>
              <Text style={[styles.singleNl, { color: theme.textPrimary }]}>
                {selectedItem.translationNl}
              </Text>

              {selectedAudio && (
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync();
                    suraytAudio.playPronunciation(
                      `${storyId}_gloss_${selectedItem.num}`,
                      selectedAudio.audioUrl,
                      1.0,
                      selectedAudio.audioAltUrl
                    );
                  }}
                  style={({ pressed }) => [
                    styles.audioBtn,
                    {
                      backgroundColor: theme.primarySoft,
                      borderColor: theme.primary,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Volume2 size={15} color={theme.primary} />
                  <Text style={[styles.audioBtnText, { color: theme.primary }]}>
                    Beluister woorduitspraak (woordenboek)
                  </Text>
                </Pressable>
              )}

              <Pressable
                onPress={() => {
                  Haptics.selectionAsync();
                  onSelectItem(null);
                }}
                style={[styles.allLinkBtn, { borderColor: theme.border }]}
              >
                <Text style={[styles.allLinkText, { color: theme.textSecondary }]}>
                  Bekijk volledige woordenlijst ({glossary.length})
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.listWrap}>
              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Search size={14} color={theme.textMuted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Zoek woord of betekenis..."
                  placeholderTextColor={theme.textMuted}
                  style={[styles.searchInput, { color: theme.textPrimary }]}
                />
                {query.length > 0 && (
                  <Pressable onPress={() => setQuery("")} hitSlop={8}>
                    <X size={14} color={theme.textMuted} />
                  </Pressable>
                )}
              </View>

              {activeSet && activeSet.size > 0 && (
                <View style={styles.filterRow}>
                  <Pressable
                    onPress={() => setOnlyCurrentParagraph(false)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: !onlyCurrentParagraph ? theme.primary : theme.surface,
                        borderColor: !onlyCurrentParagraph ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: !onlyCurrentParagraph ? "#FFFFFF" : theme.textSecondary },
                      ]}
                    >
                      Hele verhaal ({glossary.length})
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setOnlyCurrentParagraph(true)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: onlyCurrentParagraph ? theme.primary : theme.surface,
                        borderColor: onlyCurrentParagraph ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: onlyCurrentParagraph ? "#FFFFFF" : theme.textSecondary },
                      ]}
                    >
                      Deze alinea ({activeSet.size})
                    </Text>
                  </Pressable>
                </View>
              )}

              <ScrollView
                style={styles.scrollList}
                contentContainerStyle={styles.scrollListContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {filteredItems.length === 0 ? (
                  <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                    Geen woordverklaringen gevonden.
                  </Text>
                ) : (
                  filteredItems.map((item) => {
                    const matchAudio = findOfflineAudioForGlossary(item, audioIndex);
                    return (
                      <View
                        key={item.num}
                        style={[styles.glossaryRow, { borderBottomColor: theme.border }]}
                      >
                        <View style={styles.glossaryMain}>
                          <View style={styles.glossaryTop}>
                            <Text style={[styles.rowLat, { color: theme.textPrimary }]}>
                              {item.suraytLat}
                            </Text>
                            {Boolean(item.suraytSerto) && (
                              <Text style={[styles.rowSerto, { color: theme.textPrimary }]}>
                                {padSertoText(item.suraytSerto)}
                              </Text>
                            )}
                          </View>
                          <Text style={[styles.rowNl, { color: theme.textSecondary }]}>
                            {item.translationNl}
                          </Text>
                        </View>
                        {matchAudio && (
                          <Pressable
                            onPress={() => {
                              Haptics.selectionAsync();
                              suraytAudio.playPronunciation(
                                `${storyId}_gloss_${item.num}`,
                                matchAudio.audioUrl,
                                1.0,
                                matchAudio.audioAltUrl
                              );
                            }}
                            style={[styles.rowAudioBtn, { backgroundColor: theme.primarySoft }]}
                            accessibilityLabel={`Beluister ${item.suraytLat}`}
                          >
                            <Volume2 size={14} color={theme.primary} />
                          </Pressable>
                        )}
                      </View>
                    );
                  })
                )}
              </ScrollView>
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.46)",
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "82%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingBottom: 24,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitleWrap: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15 },
  singleBody: { padding: 20, gap: 10 },
  singleSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 28,
    lineHeight: 44,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  singleLat: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 18 },
  singleNl: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 15, lineHeight: 22 },
  audioBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 4,
  },
  audioBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  allLinkBtn: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    alignItems: "center",
    marginTop: 6,
  },
  allLinkText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  listWrap: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    paddingVertical: 0,
  },
  filterRow: { flexDirection: "row", gap: 8 },
  filterChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  filterChipText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  scrollList: { maxHeight: 400 },
  scrollListContent: { paddingBottom: 12 },
  emptyText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 24,
  },
  glossaryRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  glossaryMain: { flex: 1, gap: 2 },
  glossaryTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  rowLat: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, flexShrink: 1 },
  rowSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 20,
    lineHeight: 32,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  rowNl: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, lineHeight: 19 },
  rowAudioBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});

import React, { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { BookOpen, Search, Volume2, X } from "lucide-react-native";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
import { SheetHeader } from "../../../components/suryoye-ui/SheetHeader";
import type { ReadingGlossaryItem } from "../../../core/db/repositories";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { suraytAudio } from "../../../engine/audio";
import { useKeyboardHeight } from "../../../hooks/useKeyboardHeight";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { findOfflineAudioForGlossary, type OfflineWordAudioMatch } from "../model/readingTextModel";

interface EnrichedGlossaryItem {
  item: ReadingGlossaryItem;
  matchAudio: OfflineWordAudioMatch | null;
}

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
 * Dual-mode Fušoqe bottom sheet built on the detached-backdrop BottomSheet
 * so Android touch gestures never block inner ScrollView or FlatList scrolling.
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
  const { keyboardHeightSv } = useKeyboardHeight({ insideModal: true });
  const keyboardPaddingStyle = useAnimatedStyle(() => ({
    paddingBottom: keyboardHeightSv.value,
  }));
  const [query, setQuery] = useState("");
  const [onlyCurrentParagraph, setOnlyCurrentParagraph] = useState(false);
  const [prevVisible, setPrevVisible] = useState(visible);
  const [prevStoryId, setPrevStoryId] = useState(storyId);

  // Reset search/filter when opening (false -> true) or switching stories, never on close
  // so there is no visual flash during exit animations.
  if (visible !== prevVisible || storyId !== prevStoryId) {
    const justOpened = !prevVisible && visible;
    const storyChanged = storyId !== prevStoryId;
    setPrevVisible(visible);
    setPrevStoryId(storyId);
    if (justOpened || storyChanged) {
      setQuery("");
      setOnlyCurrentParagraph(false);
    }
  }

  const activeSet = useMemo(
    () => (activeParagraphNums ? new Set(activeParagraphNums) : null),
    [activeParagraphNums]
  );

  const enrichedItems = useMemo<EnrichedGlossaryItem[]>(
    () =>
      glossary.map((item) => ({
        item,
        matchAudio: findOfflineAudioForGlossary(item, audioIndex),
      })),
    [glossary, audioIndex]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedItems.filter(({ item }) => {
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
  }, [enrichedItems, query, onlyCurrentParagraph, activeSet]);

  const selectedAudio = selectedItem ? findOfflineAudioForGlossary(selectedItem, audioIndex) : null;

  const renderGlossaryRow = useCallback(
    ({ item: { item, matchAudio } }: { item: EnrichedGlossaryItem }) => (
      <View style={[styles.glossaryRow, { borderBottomColor: theme.border }]}>
        <View style={styles.glossaryMain}>
          <View style={styles.glossaryTop}>
            <Text style={[styles.rowLat, { color: theme.textPrimary }]}>{item.suraytLat}</Text>
            {Boolean(item.suraytSerto) && (
              <Text style={[styles.rowSerto, { color: theme.textPrimary }]}>
                {padSertoText(item.suraytSerto)}
              </Text>
            )}
          </View>
          <Text style={[styles.rowNl, { color: theme.textSecondary }]}>{item.translationNl}</Text>
        </View>
        {matchAudio && (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              suraytAudio.playPreview(
                `${storyId}_gloss_${item.num}`,
                matchAudio.audioUrl,
                1.0,
                matchAudio.audioAltUrl
              );
            }}
            style={[styles.rowAudioBtn, { backgroundColor: theme.primarySoft }]}
            accessibilityRole="button"
            accessibilityLabel={`Beluister ${item.suraytLat}`}
            hitSlop={6}
          >
            <Volume2 size={14} color={theme.primaryText} />
          </Pressable>
        )}
      </View>
    ),
    [storyId, theme]
  );

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      maxHeight="82%"
      contentPaddingHorizontal={0}
      bottomInsetExtra={14}
      minBottomPadding={24}
      backdropAccessibilityLabel="Sluit woordverklaring"
    >
      <SheetHeader
        title={selectedItem ? "Woordverklaring (Fušoqe)" : `Woordenlijst (${glossary.length})`}
        icon={<BookOpen size={16} color={theme.primaryText} />}
        closeVariant="plain"
        bordered
        onClose={onClose}
      />

      {selectedItem ? (
        <ScrollView
          style={styles.singleScroll}
          contentContainerStyle={styles.singleBody}
          showsVerticalScrollIndicator
          nestedScrollEnabled
          bounces={false}
        >
          {Boolean(selectedItem.suraytSerto) && (
            <Text style={[styles.singleSerto, { color: theme.textPrimary }]}>
              {padSertoText(selectedItem.suraytSerto)}
            </Text>
          )}
          <Text style={[styles.singleLat, { color: theme.primaryText }]}>
            {selectedItem.suraytLat}
          </Text>
          <Text style={[styles.singleNl, { color: theme.textPrimary }]}>
            {selectedItem.translationNl}
          </Text>

          {selectedAudio && (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                suraytAudio.playPreview(
                  `${storyId}_gloss_${selectedItem.num}`,
                  selectedAudio.audioUrl,
                  1.0,
                  selectedAudio.audioAltUrl
                );
              }}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.audioBtn,
                {
                  backgroundColor: theme.primarySoft,
                  borderColor: theme.primary,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Volume2 size={15} color={theme.primaryText} />
              <Text style={[styles.audioBtnText, { color: theme.primaryText }]}>
                Beluister woorduitspraak (woordenboek)
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              onSelectItem(null);
            }}
            accessibilityRole="button"
            style={[styles.allLinkBtn, { borderColor: theme.border }]}
          >
            <Text style={[styles.allLinkText, { color: theme.textSecondary }]}>
              Bekijk volledige woordenlijst ({glossary.length})
            </Text>
          </Pressable>
        </ScrollView>
      ) : (
        <Animated.View style={[styles.listWrap, keyboardPaddingStyle]}>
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
                accessibilityRole="button"
                accessibilityState={{ selected: !onlyCurrentParagraph }}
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
                    { color: !onlyCurrentParagraph ? theme.onPrimary : theme.textSecondary },
                  ]}
                >
                  Hele verhaal ({glossary.length})
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setOnlyCurrentParagraph(true)}
                accessibilityRole="button"
                accessibilityState={{ selected: onlyCurrentParagraph }}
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
                    { color: onlyCurrentParagraph ? theme.onPrimary : theme.textSecondary },
                  ]}
                >
                  Deze alinea ({activeSet.size})
                </Text>
              </Pressable>
            </View>
          )}

          <FlatList
            data={filteredItems}
            keyExtractor={(entry) => String(entry.item.num)}
            renderItem={renderGlossaryRow}
            style={styles.scrollList}
            contentContainerStyle={styles.scrollListContent}
            showsVerticalScrollIndicator
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            initialNumToRender={16}
            ListEmptyComponent={
              <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                Geen woordverklaringen gevonden.
              </Text>
            }
          />
        </Animated.View>
      )}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  singleScroll: { flexGrow: 0 },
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
  audioBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    flexShrink: 1,
    textAlign: "center",
  },
  allLinkBtn: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    alignItems: "center",
    marginTop: 6,
  },
  allLinkText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  listWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
    flexShrink: 1,
    minHeight: 0,
  },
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
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  filterChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  filterChipText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  scrollList: { maxHeight: 420, flexGrow: 0, flexShrink: 1, minHeight: 0 },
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
  glossaryMain: { flex: 1, minWidth: 0, gap: 2 },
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

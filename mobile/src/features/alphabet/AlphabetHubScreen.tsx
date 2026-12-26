import { useCallback, useMemo, useState } from "react";
import {
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowUpDown, Bookmark, Info, Play, X } from "lucide-react-native";
import { KeyboardScrollSpacer } from "../../components/suryoye-ui/KeyboardScrollSpacer";
import { ScreenTopBar } from "../../components/suryoye-ui/ScreenTopBar";
import { SearchField } from "../../components/suryoye-ui/SearchField";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { suraytAudio } from "../../engine/audio";
import { useAudioPlaybackState } from "../../engine/useAudioPlaybackState";
import { useSuryoyeTheme } from "../../theme/colors";
import {
  centeredContentStyle,
  COMPACT_WIDTH_BREAKPOINT,
  computeGridCardWidth,
  CONTENT_MAX_WIDTH,
} from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { LetterCard } from "./components/LetterCard";
import { LetterDetailModal } from "./components/LetterDetailModal";
import { VowelTabView } from "./components/VowelTabView";
import { useAlphabetHubController } from "./hooks/useAlphabetHubController";
import {
  CardAudioTarget,
  getCardAudioTarget,
  getLetterCardSoundDisplay,
  JOINING_CONCEPT_EXPLANATION_NL,
} from "./model/alphabetHubModel";

/**
 * Pure Surayt Alphabet & Vowels reference hub:
 * - Clean 3-column grid with uniform 3-anchor cards (direct sound variants, Serto glyph,
 *   letter name + symmetric '2 vormen' / '4 vormen' indicator).
 * - Separates passive reference from active speaking practice ('Oefen letters' entry point).
 * - Supports bookmarking letters via the 'Bewaard' filter without cluttering grid tiles.
 */
const LETTER_GRID_GAP = 10;

export default function AlphabetHubScreen() {
  const theme = useSuryoyeTheme();
  const ctrl = useAlphabetHubController();
  const audioState = useAudioPlaybackState();
  const { width: windowWidth } = useWindowDimensions();
  const isCompactWidth = windowWidth < COMPACT_WIDTH_BREAKPOINT;
  const gridColumns = isCompactWidth ? 2 : 3;
  const fallbackGridWidth = Math.max(0, Math.min(windowWidth, CONTENT_MAX_WIDTH) - 32);
  const [measuredGridWidth, setMeasuredGridWidth] = useState(0);
  const effectiveGridWidth = measuredGridWidth > 0 ? measuredGridWidth : fallbackGridWidth;
  const letterCardWidth = computeGridCardWidth(effectiveGridWidth, gridColumns, LETTER_GRID_GAP);
  const isBaseBrowse = ctrl.activeFilter === "base" && ctrl.searchQuery.trim().length === 0;

  const letterCardItems = useMemo(
    () =>
      ctrl.visibleLetters.map((letter) => ({
        letter,
        soundDisplay: getLetterCardSoundDisplay(letter, ctrl.allLetters, isBaseBrowse),
        audioTarget: getCardAudioTarget(letter),
      })),
    [ctrl.visibleLetters, ctrl.allLetters, isBaseBrowse]
  );

  const handlePlayCardAudio = useCallback((target: CardAudioTarget) => {
    triggerSelectionHaptic();
    suraytAudio.togglePronunciation(target.itemKey, target.audioUrl, 1.0, target.audioAltUrl);
  }, []);

  const handleGridLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0) {
      setMeasuredGridWidth((prev) => (Math.abs(nextWidth - prev) > 0.5 ? nextWidth : prev));
    }
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ScreenTopBar
        centered
        title="Alfabet"
        subtitle="Serto en klinkers"
        onBack={ctrl.goBack}
        right={
          <Pressable
            onPress={ctrl.openPractice}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.practicePill,
              { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Play size={12} color={theme.onPrimary} fill={theme.onPrimary} />
            <Text style={[styles.practicePillText, { color: theme.onPrimary }]}>
              {ctrl.activeTab === "vowels" ? "Oefen klinkers" : "Oefen letters"}
            </Text>
          </Pressable>
        }
      />

      <View style={styles.tabRow}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            ctrl.setActiveTab("letters");
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: ctrl.activeTab === "letters" }}
          style={[
            styles.tabBtn,
            {
              backgroundColor: ctrl.activeTab === "letters" ? theme.primary : theme.surfaceElevated,
              borderColor: ctrl.activeTab === "letters" ? theme.primary : theme.border,
            },
          ]}
        >
          <Text
            style={[
              styles.tabLabel,
              { color: ctrl.activeTab === "letters" ? theme.onPrimary : theme.textSecondary },
            ]}
          >
            Letters ({ctrl.counts.base})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            ctrl.setActiveTab("vowels");
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: ctrl.activeTab === "vowels" }}
          style={[
            styles.tabBtn,
            {
              backgroundColor: ctrl.activeTab === "vowels" ? theme.primary : theme.surfaceElevated,
              borderColor: ctrl.activeTab === "vowels" ? theme.primary : theme.border,
            },
          ]}
        >
          <Text
            style={[
              styles.tabLabel,
              { color: ctrl.activeTab === "vowels" ? theme.onPrimary : theme.textSecondary },
            ]}
          >
            Klinkers ({ctrl.vowelSummary.suraytVowelCount})
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {ctrl.activeTab === "letters" ? (
          <>
            <View
              style={[styles.searchSortRow, isCompactWidth && styles.searchSortRowCompact]}
              testID="alphabet-search-sort-row"
            >
              <SearchField
                value={ctrl.searchQuery}
                onChangeText={ctrl.setSearchQuery}
                placeholder="Zoek letter of klank..."
                size="sm"
                style={[styles.searchField, isCompactWidth && styles.searchFieldCompact]}
              />

              <View
                style={[styles.searchActionsRow, isCompactWidth && styles.searchActionsRowCompact]}
              >
                <Pressable
                  onPress={ctrl.toggleSortOrder}
                  accessibilityRole="button"
                  accessibilityLabel={
                    ctrl.sortOrder === "syriac"
                      ? "Sorteervolgorde: Olaf naar Taw"
                      : "Sorteervolgorde: A naar Z"
                  }
                  style={({ pressed }) => [
                    styles.sortBtn,
                    {
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <ArrowUpDown size={13} color={theme.primaryText} />
                  <Text style={[styles.sortLabel, { color: theme.textPrimary }]} numberOfLines={1}>
                    {ctrl.sortOrder === "syriac" ? "Olaf → Taw" : "A → Z"}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    ctrl.setShowJoiningInfo((prev) => !prev);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: ctrl.showJoiningInfo }}
                  accessibilityLabel="Uitleg over 2 en 4 vormen in Serto"
                  style={({ pressed }) => [
                    styles.infoIconBtn,
                    {
                      backgroundColor: ctrl.showJoiningInfo
                        ? theme.primarySoft
                        : theme.surfaceElevated,
                      borderColor: ctrl.showJoiningInfo ? theme.primary : theme.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Info
                    size={16}
                    color={ctrl.showJoiningInfo ? theme.primaryText : theme.textSecondary}
                  />
                </Pressable>
              </View>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipRow}
              style={styles.filterScroll}
            >
              {ctrl.filterSegments.map((seg) => {
                const isActive =
                  ctrl.searchQuery.trim().length === 0 && ctrl.activeFilter === seg.key;
                return (
                  <Pressable
                    key={seg.key}
                    onPress={() => ctrl.selectFilter(seg.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActive }}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: isActive ? theme.primarySoft : theme.surfaceElevated,
                        borderColor: isActive ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    {seg.key === "saved" && (
                      <Bookmark
                        size={11}
                        color={isActive ? theme.primaryText : theme.textSecondary}
                        fill={isActive ? theme.primary : "none"}
                      />
                    )}
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: isActive ? theme.primaryText : theme.textSecondary },
                      ]}
                    >
                      {seg.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {ctrl.showJoiningInfo && (
              <View
                style={[
                  styles.infoPopover,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                ]}
              >
                <View style={styles.infoPopoverHeader}>
                  <Text style={[styles.infoPopoverTitle, { color: theme.textPrimary }]}>
                    2 en 4 vormen in Serto
                  </Text>
                  <Pressable
                    onPress={() => {
                      triggerSelectionHaptic();
                      ctrl.setShowJoiningInfo(false);
                    }}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Sluit uitleg"
                  >
                    <X size={15} color={theme.textMuted} />
                  </Pressable>
                </View>
                <Text style={[styles.infoPopoverBody, { color: theme.textSecondary }]}>
                  {JOINING_CONCEPT_EXPLANATION_NL} Letters met 4 vormen verbinden aan beide kanten.
                  Letters met 2 vormen sluiten alleen rechts aan.
                </Text>
              </View>
            )}

            {ctrl.visibleLetters.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                  Geen letters gevonden voor &quot;{ctrl.searchQuery}&quot;.
                </Text>
              </View>
            ) : (
              <View
                style={styles.letterGrid}
                onLayout={handleGridLayout}
                testID="alphabet-letter-grid"
              >
                {letterCardItems.map(({ letter, soundDisplay, audioTarget }) => (
                  <LetterCard
                    key={letter.id}
                    letter={letter}
                    cardWidth={letterCardWidth}
                    soundDisplay={soundDisplay}
                    audioTarget={audioTarget}
                    isSaved={ctrl.savedLetterIds.has(letter.id)}
                    isAudioLoading={
                      Boolean(audioTarget) &&
                      audioState.activeItemId === audioTarget?.itemKey &&
                      audioState.status === "loading"
                    }
                    isAudioPlaying={
                      Boolean(audioTarget) &&
                      audioState.activeItemId === audioTarget?.itemKey &&
                      audioState.status === "playing"
                    }
                    onPlayAudio={handlePlayCardAudio}
                    onPress={ctrl.setSelectedLetter}
                  />
                ))}
              </View>
            )}
          </>
        ) : (
          <VowelTabView vowels={ctrl.allVowels} />
        )}
        <KeyboardScrollSpacer />
      </ScrollView>

      <LetterDetailModal
        letter={ctrl.selectedLetter}
        allLetters={ctrl.allLetters}
        isSaved={ctrl.selectedLetter ? ctrl.savedLetterIds.has(ctrl.selectedLetter.id) : false}
        onToggleSave={ctrl.toggleSavedLetter}
        onSelectLetter={ctrl.setSelectedLetter}
        onOpenWrite={ctrl.openLetterWrite}
        onOpenVowelsTab={ctrl.openVowelsTab}
        onClose={() => ctrl.setSelectedLetter(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  practicePill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  practicePillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  tabRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    ...centeredContentStyle,
  },
  tabBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 9,
    alignItems: "center",
  },
  tabLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 32,
    ...centeredContentStyle,
  },
  searchSortRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  searchSortRowCompact: {
    flexDirection: "column",
    alignItems: "stretch",
  },
  searchField: {
    flex: 1,
    minWidth: 0,
  },
  searchFieldCompact: {
    flex: 0,
    width: "100%",
  },
  searchActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  searchActionsRowCompact: {
    justifyContent: "flex-start",
  },
  sortBtn: {
    height: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 10,
  },
  sortLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  infoIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  filterScroll: {
    marginBottom: 10,
  },
  filterChipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingRight: 4,
  },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterChipText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  infoPopover: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    gap: 4,
  },
  infoPopoverHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  infoPopoverTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  infoPopoverBody: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
  },
  letterGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "stretch",
    gap: LETTER_GRID_GAP,
  },
  emptyBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    textAlign: "center",
  },
});

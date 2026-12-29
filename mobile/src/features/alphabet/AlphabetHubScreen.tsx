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
import {
  EmptyStateView,
  KeyboardScrollSpacer,
  NoticeBox,
  Pill,
  PILL_ROW_HIT_SLOP,
  ScreenTopBar,
  SearchField,
  SegmentedControl,
  SurfaceCard,
} from "@suryoye-ui";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { suraytAudio } from "../../engine/audio";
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
          <Pill
            label={ctrl.activeTab === "vowels" ? "Oefen klinkers" : "Oefen letters"}
            size="md"
            tone="solidPrimary"
            hitSlop={PILL_ROW_HIT_SLOP}
            leadingIcon={<Play size={12} color={theme.onPrimary} fill={theme.onPrimary} />}
            onPress={ctrl.openPractice}
          />
        }
      />

      <SegmentedControl
        variant="cards"
        size="md"
        haptic="selection"
        options={[
          { value: "letters", label: `Letters (${ctrl.counts.base})` },
          { value: "vowels", label: `Klinkers (${ctrl.vowelSummary.suraytVowelCount})` },
        ]}
        value={ctrl.activeTab}
        onChange={ctrl.setActiveTab}
        style={styles.tabRow}
      />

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
                <Pill
                  label={ctrl.sortOrder === "syriac" ? "Olaf → Taw" : "A → Z"}
                  size="sm"
                  tone="elevated"
                  bordered
                  accessibilityLabel={
                    ctrl.sortOrder === "syriac"
                      ? "Sorteervolgorde: Olaf naar Taw"
                      : "Sorteervolgorde: A naar Z"
                  }
                  leadingIcon={<ArrowUpDown size={13} color={theme.textSecondary} />}
                  hitSlop={PILL_ROW_HIT_SLOP}
                  onPress={ctrl.toggleSortOrder}
                />

                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    ctrl.setShowJoiningInfo((prev) => !prev);
                  }}
                  hitSlop={3}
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
                  <Pill
                    key={seg.key}
                    label={seg.label}
                    size="sm"
                    tone={isActive ? "primary" : "elevated"}
                    bordered
                    selected={isActive}
                    hitSlop={PILL_ROW_HIT_SLOP}
                    leadingIcon={
                      seg.key === "saved" ? (
                        <Bookmark
                          size={11}
                          color={isActive ? theme.primaryText : theme.textSecondary}
                          fill={isActive ? theme.primary : "none"}
                        />
                      ) : undefined
                    }
                    onPress={() => ctrl.selectFilter(seg.key)}
                  />
                );
              })}
            </ScrollView>

            {ctrl.showJoiningInfo && (
              <NoticeBox
                tone="info"
                title="2 en 4 vormen in Serto"
                style={styles.infoPopover}
                action={
                  <Pill
                    label="Sluiten"
                    size="sm"
                    tone="neutral"
                    bordered
                    leadingIcon={<X size={13} color={theme.textSecondary} />}
                    accessibilityLabel="Sluit uitleg"
                    onPress={() => {
                      triggerSelectionHaptic();
                      ctrl.setShowJoiningInfo(false);
                    }}
                  />
                }
              >
                {JOINING_CONCEPT_EXPLANATION_NL} Letters met 4 vormen verbinden aan beide kanten.
                Letters met 2 vormen sluiten alleen rechts aan.
              </NoticeBox>
            )}

            {ctrl.visibleLetters.length === 0 ? (
              <SurfaceCard padding="lg">
                <EmptyStateView
                  variant="inline"
                  message={
                    ctrl.searchQuery.trim().length > 0
                      ? `Geen letters gevonden voor "${ctrl.searchQuery.trim()}".`
                      : "Geen letters gevonden."
                  }
                />
              </SurfaceCard>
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
  tabRow: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    ...centeredContentStyle,
  },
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
    minHeight: 44,
  },
  searchActionsRowCompact: {
    justifyContent: "flex-start",
  },
  infoIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  filterScroll: {
    marginBottom: 6,
  },
  filterChipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
    paddingRight: 4,
  },
  infoPopover: {
    marginBottom: 10,
  },
  letterGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "stretch",
    gap: LETTER_GRID_GAP,
  },
});

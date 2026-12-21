import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, ArrowUpDown, Bookmark, Info, Play, Search, X } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { LetterCard } from "./components/LetterCard";
import { LetterDetailModal } from "./components/LetterDetailModal";
import { VowelTabView } from "./components/VowelTabView";
import { useAlphabetHubController } from "./hooks/useAlphabetHubController";
import {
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
export default function AlphabetHubScreen() {
  const theme = useSuryoyeTheme();
  const ctrl = useAlphabetHubController();
  const isBaseBrowse = ctrl.activeFilter === "base" && ctrl.searchQuery.trim().length === 0;

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <Pressable
          onPress={ctrl.goBack}
          hitSlop={10}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Terug"
        >
          <ArrowLeft size={22} color={theme.textPrimary} />
        </Pressable>

        <View style={styles.titleWrap}>
          <Text style={[styles.title, { color: theme.textPrimary }]} numberOfLines={1}>
            Alfabet
          </Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]} numberOfLines={1}>
            Serto en klinkers
          </Text>
        </View>

        <Pressable
          onPress={ctrl.openPractice}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.practicePill,
            { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Play size={12} color="#FFFFFF" fill="#FFFFFF" />
          <Text style={styles.practicePillText}>
            {ctrl.activeTab === "vowels" ? "Oefen klinkers" : "Oefen letters"}
          </Text>
        </Pressable>
      </View>

      <View style={styles.tabRow}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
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
              { color: ctrl.activeTab === "letters" ? "#FFFFFF" : theme.textSecondary },
            ]}
          >
            Letters ({ctrl.counts.base})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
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
              { color: ctrl.activeTab === "vowels" ? "#FFFFFF" : theme.textSecondary },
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
            <View style={styles.searchSortRow}>
              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                ]}
              >
                <Search size={16} color={theme.textMuted} />
                <TextInput
                  value={ctrl.searchQuery}
                  onChangeText={ctrl.setSearchQuery}
                  placeholder="Zoek letter of klank..."
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.searchInput, { color: theme.textPrimary }]}
                />
                {ctrl.searchQuery.length > 0 && (
                  <Pressable
                    onPress={() => ctrl.setSearchQuery("")}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Wis zoekopdracht"
                  >
                    <X size={16} color={theme.textMuted} />
                  </Pressable>
                )}
              </View>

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
                  Haptics.selectionAsync();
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
                      Haptics.selectionAsync();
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
              <View style={styles.letterGrid}>
                {ctrl.visibleLetters.map((letter) => (
                  <LetterCard
                    key={letter.id}
                    letter={letter}
                    soundDisplay={getLetterCardSoundDisplay(letter, ctrl.allLetters, isBaseBrowse)}
                    audioTarget={getCardAudioTarget(letter)}
                    isSaved={ctrl.savedLetterIds.has(letter.id)}
                    onPress={ctrl.setSelectedLetter}
                  />
                ))}
              </View>
            )}
          </>
        ) : (
          <VowelTabView vowels={ctrl.allVowels} />
        )}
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
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  backBtn: { padding: 4 },
  titleWrap: { flex: 1 },
  title: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 18 },
  subtitle: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 11 },
  practicePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  practicePillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    color: "#FFFFFF",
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
  searchBox: {
    flex: 1,
    height: 38,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 11,
  },
  searchInput: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    paddingVertical: 0,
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
    gap: 10,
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

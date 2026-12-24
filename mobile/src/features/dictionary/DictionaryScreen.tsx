import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { BookOpen, BookText, Search } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { ReferenceLibraryPane } from "../reading/components/ReferenceLibraryPane";
import { AlphabetIndexRail } from "./components/AlphabetIndexRail";
import { AlphabetModeBar } from "./components/AlphabetModeBar";
import { AlphabetPickerModal } from "./components/AlphabetPickerModal";
import { DictionaryHeader } from "./components/DictionaryHeader";
import {
  DictionaryEmptyState,
  DictionaryQuickLinksBar,
  DictionarySectionHeader,
} from "./components/DictionaryListChrome";
import { DictionaryOptionsSheet } from "./components/DictionaryOptionsSheet";
import { DictionaryWordRow } from "./components/DictionaryWordRow";
import { VerbConjugationModal } from "./components/VerbConjugationModal";
import { WordDetailModal } from "./components/WordDetailModal";
import { type DictionaryListItem, isAlphabeticalSortMode } from "./dictionaryModel";
import { useDictionaryController } from "./useDictionaryController";

type NaslagSection = "words" | "readings" | "surcofo";

const keyExtractor = (item: DictionaryListItem): string => item.key;

/**
 * Unified offline Surayt-Dutch Reference (Naslag) hub with in-place switching
 * between Woordenboek, Verhalen (Qëryono), and Grammatica (Surcofo).
 */
export default function DictionaryScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { section } = useLocalSearchParams<{ section?: string }>();
  const flatListRef = useRef<FlatList<DictionaryListItem>>(null);
  const ctrl = useDictionaryController(flatListRef);

  const [activeSection, setActiveSection] = useState<NaslagSection>(() =>
    section === "readings" || section === "surcofo" ? section : "words"
  );

  useEffect(() => {
    if (section === "readings" || section === "surcofo" || section === "words") {
      setActiveSection(section);
    }
  }, [section]);

  const handleNavigate = useCallback(
    (path: string) => {
      router.push(path as any);
    },
    [router]
  );

  const handleOpenAlphabetPicker = useCallback(() => {
    ctrl.setAlphabetPickerVisible(true);
  }, [ctrl]);

  const handleOpenWriteWord = useCallback(
    (word: { id: string }) => {
      ctrl.handleCloseDetail();
      router.push({ pathname: "/dictionary/write", params: { wordId: word.id } } as any);
    },
    [ctrl, router]
  );

  const renderItem = useCallback(
    ({ item }: { item: DictionaryListItem }) => {
      if (item.type === "quick_links") {
        return <DictionaryQuickLinksBar theme={theme} onNavigate={handleNavigate} />;
      }

      if (item.type === "header") {
        return (
          <DictionarySectionHeader
            title={item.title}
            subtitle={item.subtitle}
            letter={item.letter}
            isActiveChapter={item.isActiveChapter}
            theme={theme}
            onOpenAlphabetPicker={handleOpenAlphabetPicker}
          />
        );
      }

      return (
        <DictionaryWordRow
          item={item.item}
          theme={theme}
          primaryLanguage={ctrl.primaryRowLanguage}
          onPressRow={ctrl.handleOpenDetail}
          onPressAudio={ctrl.handlePlayAudio}
        />
      );
    },
    [
      theme,
      handleNavigate,
      handleOpenAlphabetPicker,
      ctrl.primaryRowLanguage,
      ctrl.handleOpenDetail,
      ctrl.handlePlayAudio,
    ]
  );

  const emptyComponent = useMemo(
    () => (
      <DictionaryEmptyState
        theme={theme}
        canReset={ctrl.isSearching || ctrl.effectiveFilter !== "all"}
        onReset={ctrl.handleResetFilters}
      />
    ),
    [theme, ctrl.isSearching, ctrl.effectiveFilter, ctrl.handleResetFilters]
  );

  const showAlphaRail = ctrl.alphabetIndex.length > 1;
  const hasActiveOptions =
    ctrl.visualSortMode !== "curriculum" || ctrl.effectiveFilter === "learned";
  const listRenderKey = ctrl.isSearching ? "search" : ctrl.sortMode;

  const sectionTabs: {
    key: NaslagSection;
    label: string;
    icon: "words" | "readings" | "surcofo";
    weight: number;
  }[] = [
    { key: "words", label: "Woordenboek", icon: "words", weight: 1.32 },
    { key: "readings", label: "Verhalen", icon: "readings", weight: 0.94 },
    { key: "surcofo", label: "Grammatica", icon: "surcofo", weight: 1.08 },
  ];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <View style={[styles.naslagBar, { borderBottomColor: theme.border }]}>
        <View style={styles.naslagBarInner}>
          <Text style={[styles.naslagTitle, { color: theme.textPrimary }]}>Naslag</Text>
          <View
            style={[
              styles.segmentTrack,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            {sectionTabs.map((tab) => {
              const active = activeSection === tab.key;
              const iconColor = active ? theme.onPrimary : theme.textSecondary;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setActiveSection(tab.key);
                  }}
                  style={[
                    styles.segmentBtn,
                    { flex: tab.weight },
                    active && { backgroundColor: theme.primary },
                  ]}
                >
                  {tab.icon === "words" ? (
                    <Search size={13} color={iconColor} />
                  ) : tab.icon === "readings" ? (
                    <BookOpen size={13} color={iconColor} />
                  ) : (
                    <BookText size={13} color={iconColor} />
                  )}
                  <Text
                    style={[
                      styles.segmentLabel,
                      { color: active ? theme.onPrimary : theme.textSecondary },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {activeSection !== "words" ? (
        <ReferenceLibraryPane mode={activeSection} />
      ) : (
        <>
          <DictionaryHeader
            query={ctrl.query}
            visibleCount={ctrl.filteredEntries.length}
            learnedCount={ctrl.counts.learned}
            activeFilter={ctrl.effectiveFilter}
            hasActiveOptions={hasActiveOptions}
            recentSearches={ctrl.recentSearches}
            hideTitle
            onChangeQuery={ctrl.handleChangeQuery}
            onSubmitSearch={ctrl.recordRecentSearch}
            onSelectSuggestion={ctrl.handleSelectSuggestion}
            onOpenOptions={() => ctrl.setOptionsVisible(true)}
            onClearLearnedFilter={() => ctrl.handleChangeFilter("all")}
          />

          {isAlphabeticalSortMode(ctrl.visualSortMode) && !ctrl.isSearching && (
            <AlphabetModeBar
              activeSortMode={ctrl.visualSortMode}
              activeLetter={ctrl.effectiveActiveLetter}
              showPickerButton={showAlphaRail}
              onSelectSortMode={ctrl.handleChangeSortMode}
              onOpenPicker={handleOpenAlphabetPicker}
            />
          )}

          <View style={styles.listWrap}>
            <Animated.View style={[styles.listAnimatedWrap, ctrl.listAnimatedStyle]}>
              <FlatList
                key={listRenderKey}
                ref={flatListRef}
                data={ctrl.flatResult.items}
                keyExtractor={keyExtractor}
                renderItem={renderItem}
                getItemLayout={ctrl.getItemLayout}
                stickyHeaderIndices={ctrl.flatResult.stickyHeaderIndices}
                onViewableItemsChanged={ctrl.handleViewableItemsChanged.current}
                viewabilityConfig={ctrl.viewabilityConfigRef.current}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
                initialNumToRender={8}
                maxToRenderPerBatch={8}
                windowSize={5}
                updateCellsBatchingPeriod={25}
                removeClippedSubviews={Platform.OS === "android" && !ctrl.isAlphaMode}
                contentContainerStyle={[
                  styles.listContent,
                  showAlphaRail && styles.listContentWithRail,
                ]}
                onScrollToIndexFailed={ctrl.handleScrollToIndexFailed}
                ListEmptyComponent={emptyComponent}
              />
            </Animated.View>

            {showAlphaRail && (
              <AlphabetIndexRail
                items={ctrl.alphabetIndex}
                activeLetter={ctrl.effectiveActiveLetter}
                onSelectEntry={ctrl.handleJumpToEntry}
              />
            )}
          </View>
        </>
      )}

      <DictionaryOptionsSheet
        visible={ctrl.optionsVisible}
        sortMode={ctrl.visualSortMode}
        activeFilter={ctrl.effectiveFilter}
        learnedCount={ctrl.counts.learned}
        onChangeSortMode={ctrl.handleChangeSortMode}
        onChangeFilter={ctrl.handleChangeFilter}
        onClose={() => ctrl.setOptionsVisible(false)}
      />

      {isAlphabeticalSortMode(ctrl.visualSortMode) && (
        <AlphabetPickerModal
          visible={ctrl.alphabetPickerVisible}
          items={ctrl.alphabetIndex}
          activeLetter={ctrl.effectiveActiveLetter}
          sortMode={ctrl.visualSortMode}
          onChangeSortMode={ctrl.handleChangeSortMode}
          onSelectEntry={ctrl.handleJumpToEntry}
          onClose={() => ctrl.setAlphabetPickerVisible(false)}
        />
      )}

      <WordDetailModal
        entry={ctrl.selectedEntry}
        context={ctrl.selectedContext}
        previousEntry={
          ctrl.detailHistory.length > 0 ? ctrl.detailHistory[ctrl.detailHistory.length - 1] : null
        }
        activeLessonOrder={ctrl.activeLessonOrder}
        onClose={ctrl.handleCloseDetail}
        onNavigateBack={ctrl.handleNavigateBackDetail}
        onOpenConjugations={ctrl.handleOpenConjugations}
        onOpenWrite={handleOpenWriteWord}
        onSelectRelatedWord={ctrl.handleSelectRelatedWord}
      />

      <VerbConjugationModal
        word={ctrl.selectedVerb}
        conjugations={ctrl.selectedConjugations}
        onClose={() => ctrl.setSelectedVerb(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  naslagBar: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  naslagBarInner: {
    ...centeredContentStyle,
    gap: 10,
  },
  naslagTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 22,
    letterSpacing: -0.3,
  },
  segmentTrack: {
    flexDirection: "row",
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  segmentLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    flexShrink: 1,
    textAlign: "center",
  },
  listWrap: { ...centeredContentStyle, flex: 1, position: "relative" },
  listAnimatedWrap: { flex: 1 },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  listContentWithRail: {
    paddingRight: 46,
  },
});

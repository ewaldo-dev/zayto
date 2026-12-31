import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSuryoyeTheme } from "../../theme/colors";
import { CONTENT_MAX_WIDTH, centeredContentStyle } from "../../theme/layout";
import { KeyboardScrollSpacer, TabScreenHeader } from "@suryoye-ui";
import { AlphabetReferencePane } from "../alphabet/components/AlphabetReferencePane";
import { useAlphabetHubController } from "../alphabet/hooks/useAlphabetHubController";
import { ReferenceLibraryPane } from "../reading/components/ReferenceLibraryPane";
import { AlphabetIndexRail } from "./components/AlphabetIndexRail";
import { AlphabetModeBar } from "./components/AlphabetModeBar";
import { AlphabetPickerModal } from "./components/AlphabetPickerModal";
import { DictionaryHeader } from "./components/DictionaryHeader";
import { DictionaryEmptyState, DictionarySectionHeader } from "./components/DictionaryListChrome";
import { DictionaryOptionsSheet } from "./components/DictionaryOptionsSheet";
import { DictionaryWordRow } from "./components/DictionaryWordRow";
import { NaslagSection, NaslagSectionTabs } from "./components/NaslagSectionTabs";
import { VerbConjugationModal } from "./components/VerbConjugationModal";
import { WordDetailModal } from "./components/WordDetailModal";
import { type DictionaryListItem, isAlphabeticalSortMode } from "./dictionaryModel";
import { useDictionaryController } from "./useDictionaryController";

const keyExtractor = (item: DictionaryListItem): string => item.key;

function NaslagAlphabetPane() {
  const alphabetCtrl = useAlphabetHubController();
  return <AlphabetReferencePane ctrl={alphabetCtrl} showPracticeAction insideTabBar />;
}

/**
 * Unified offline Surayt-Dutch Reference (Naslag) hub with in-place switching
 * between Woorden, Verhalen (Qëryono), Gram. (Surcofo), and Olafbeṯ (alphabet & script guide).
 */
export default function DictionaryScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const { section } = useLocalSearchParams<{ section?: string | string[] }>();
  const flatListRef = useRef<FlatList<DictionaryListItem>>(null);
  const { width: windowWidth, fontScale } = useWindowDimensions();
  // The window is right on phones; a side bar only shows in the measured width.
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);
  const listWidth = measuredWidth ?? Math.min(windowWidth, CONTENT_MAX_WIDTH);
  const rowMetrics = useMemo(() => ({ listWidth, fontScale }), [listWidth, fontScale]);
  const ctrl = useDictionaryController(flatListRef, rowMetrics);

  const rawSectionParam = Array.isArray(section) ? section[0] : section;
  const normalizedSectionParam: NaslagSection | null =
    rawSectionParam === "readings" ||
    rawSectionParam === "surcofo" ||
    rawSectionParam === "alphabet" ||
    rawSectionParam === "words"
      ? rawSectionParam
      : null;
  const [prevSectionParam, setPrevSectionParam] = useState<NaslagSection | null>(
    normalizedSectionParam
  );
  const [activeSection, setActiveSection] = useState<NaslagSection>(
    normalizedSectionParam ?? "words"
  );
  const [pendingSections, setPendingSections] = useState<NaslagSection[]>([]);
  const prevAnimatedSectionRef = useRef<NaslagSection>(activeSection);
  const sectionOpacity = useSharedValue(1);
  const sectionTranslateY = useSharedValue(0);

  useEffect(() => {
    if (prevAnimatedSectionRef.current === activeSection) {
      return;
    }
    prevAnimatedSectionRef.current = activeSection;
    if (reducedMotion) {
      sectionOpacity.set(1);
      sectionTranslateY.set(0);
      return;
    }
    sectionOpacity.set(0.35);
    sectionTranslateY.set(5);
    sectionOpacity.set(withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic) }));
    sectionTranslateY.set(withTiming(0, { duration: 150, easing: Easing.out(Easing.cubic) }));
  }, [activeSection, reducedMotion, sectionOpacity, sectionTranslateY]);

  const sectionAnimatedStyle = useAnimatedStyle(() => ({
    opacity: sectionOpacity.value,
    transform: [{ translateY: sectionTranslateY.value }],
  }));

  if (normalizedSectionParam !== prevSectionParam) {
    setPrevSectionParam(normalizedSectionParam);
    if (normalizedSectionParam === null) {
      if (pendingSections.length > 0) {
        setPendingSections([]);
      }
    } else {
      const pendingIdx = pendingSections.indexOf(normalizedSectionParam);
      if (pendingIdx >= 0) {
        // Consume this in-flight local setParams update (and any earlier superseded ones)
        // without bouncing activeSection back.
        setPendingSections(pendingSections.slice(pendingIdx + 1));
      } else {
        // External deep link that was not triggered locally: apply immediately.
        if (pendingSections.length > 0) {
          setPendingSections([]);
        }
        setActiveSection(normalizedSectionParam);
      }
    }
  }

  const handleSelectSection = useCallback(
    (next: NaslagSection) => {
      if (next === activeSection) {
        return;
      }
      setActiveSection(next);
      if (next !== normalizedSectionParam) {
        setPendingSections((prev) => [...prev, next]);
      }
      router.setParams({ section: next });
    },
    [activeSection, normalizedSectionParam, router]
  );

  const handleOpenAlphabetPicker = useCallback(() => {
    ctrl.setAlphabetPickerVisible(true);
  }, [ctrl]);

  const handleOpenWriteWord = useCallback(
    (word: { id: string }) => {
      ctrl.handleCloseDetail();
      router.push({ pathname: "/dictionary/write", params: { wordId: word.id } });
    },
    [ctrl, router]
  );

  const renderItem = useCallback(
    ({ item }: { item: DictionaryListItem }) => {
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
          metrics={rowMetrics}
          primaryLanguage={ctrl.primaryRowLanguage}
          onPressRow={ctrl.handleOpenDetail}
          onPressAudio={ctrl.handlePlayAudio}
        />
      );
    },
    [
      theme,
      rowMetrics,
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
  // Keep FlatList mounted while typing so ListHeaderComponent's SearchField keeps focus.
  const listRenderKey = ctrl.sortMode;
  // ListHeaderComponent occupies child index 0 in FlatList's internal ScrollView.
  const stickyHeaderIndices = useMemo(
    () => ctrl.flatResult.stickyHeaderIndices.map((idx) => idx + 1),
    [ctrl.flatResult.stickyHeaderIndices]
  );

  const listHeaderComponent = useMemo(
    () => (
      <DictionaryHeader
        query={ctrl.query}
        visibleCount={ctrl.filteredEntries.length}
        learnedCount={ctrl.counts.learned}
        activeFilter={ctrl.effectiveFilter}
        hasActiveOptions={hasActiveOptions}
        recentSearches={ctrl.recentSearches}
        onChangeQuery={ctrl.handleChangeQuery}
        onSubmitSearch={ctrl.recordRecentSearch}
        onSelectSuggestion={ctrl.handleSelectSuggestion}
        onOpenOptions={() => ctrl.setOptionsVisible(true)}
        onClearLearnedFilter={() => ctrl.handleChangeFilter("all")}
      />
    ),
    [
      ctrl.query,
      ctrl.filteredEntries.length,
      ctrl.counts.learned,
      ctrl.effectiveFilter,
      hasActiveOptions,
      ctrl.recentSearches,
      ctrl.handleChangeQuery,
      ctrl.recordRecentSearch,
      ctrl.handleSelectSuggestion,
      ctrl.setOptionsVisible,
      ctrl.handleChangeFilter,
    ]
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <View style={[styles.naslagBar, { borderBottomColor: theme.border }]}>
        <TabScreenHeader title="Naslag">
          <NaslagSectionTabs activeSection={activeSection} onSelectSection={handleSelectSection} />
        </TabScreenHeader>
      </View>

      <Animated.View style={[styles.sectionPane, sectionAnimatedStyle]}>
        {activeSection === "alphabet" ? (
          <NaslagAlphabetPane />
        ) : activeSection !== "words" ? (
          <ReferenceLibraryPane mode={activeSection} />
        ) : (
          <>
            {isAlphabeticalSortMode(ctrl.visualSortMode) && !ctrl.isSearching && (
              <AlphabetModeBar
                activeSortMode={ctrl.visualSortMode}
                activeLetter={ctrl.effectiveActiveLetter}
                showPickerButton={showAlphaRail}
                onSelectSortMode={ctrl.handleChangeSortMode}
                onOpenPicker={handleOpenAlphabetPicker}
              />
            )}

            <View
              style={styles.listWrap}
              onLayout={(event) => setMeasuredWidth(event.nativeEvent.layout.width)}
            >
              <Animated.View style={[styles.listAnimatedWrap, ctrl.listAnimatedStyle]}>
                <FlatList
                  key={listRenderKey}
                  ref={flatListRef}
                  data={ctrl.flatResult.items}
                  keyExtractor={keyExtractor}
                  renderItem={renderItem}
                  getItemLayout={ctrl.getItemLayout}
                  stickyHeaderIndices={stickyHeaderIndices}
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
                  ListHeaderComponent={listHeaderComponent}
                  ListEmptyComponent={emptyComponent}
                  ListFooterComponent={<KeyboardScrollSpacer insideTabBar />}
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
      </Animated.View>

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
  sectionPane: { flex: 1 },
  naslagBar: {
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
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

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  LayoutChangeEvent,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useRouter } from "expo-router";
import { KeyboardScrollSpacer } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { CONTENT_MAX_WIDTH, centeredContentStyle } from "../../../theme/layout";
import { type DictionaryListItem, isAlphabeticalSortMode } from "../dictionaryModel";
import { useDictionaryController } from "../useDictionaryController";
import { AlphabetIndexRail } from "./AlphabetIndexRail";
import { AlphabetModeBar } from "./AlphabetModeBar";
import { AlphabetPickerModal } from "./AlphabetPickerModal";
import { DictionaryHeader } from "./DictionaryHeader";
import { DictionaryEmptyState, DictionarySectionHeader } from "./DictionaryListChrome";
import { DictionaryOptionsSheet } from "./DictionaryOptionsSheet";
import { DictionaryParadigmMatchesSection } from "./DictionaryParadigmMatchesSection";
import { DictionaryWordRow } from "./DictionaryWordRow";
import { WordDetailModal } from "./WordDetailModal";
import type { ParadigmFormEntry } from "../../../core/db/repositories/ParadigmRepository";
import { ParadigmModal } from "../../paradigms/components/ParadigmModal";
import { buildParadigmWriteRoute } from "../../paradigms/model/paradigmModel";

const keyExtractor = (item: DictionaryListItem): string => item.key;

/** The Woorden tab of Naslag: search, the word list with its A-Z rail, and the word sheets. */
export function DictionaryWordsPane({ isActive }: { isActive: boolean }) {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const flatListRef = useRef<FlatList<DictionaryListItem>>(null);
  const { width: windowWidth, fontScale } = useWindowDimensions();
  // The window is right on phones; a side bar only shows in the measured width.
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);
  const listWidth = measuredWidth ?? Math.min(windowWidth, CONTENT_MAX_WIDTH);
  const rowMetrics = useMemo(() => ({ listWidth, fontScale }), [listWidth, fontScale]);
  const ctrl = useDictionaryController(flatListRef, rowMetrics);

  // A native Modal stays on screen above a hidden pane, so a hidden pane closes its sheets.
  useEffect(() => {
    if (isActive) return;
    ctrl.handleCloseDetail();
    ctrl.handleCloseParadigm();
    ctrl.setOptionsVisible(false);
    ctrl.setAlphabetPickerVisible(false);
  }, [
    isActive,
    ctrl.handleCloseDetail,
    ctrl.handleCloseParadigm,
    ctrl.setOptionsVisible,
    ctrl.setAlphabetPickerVisible,
  ]);

  // A hidden pane measures 0, which would rebuild every row height for nothing.
  const handleListLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0) {
      setMeasuredWidth((prev) =>
        prev === null || Math.abs(nextWidth - prev) > 0.5 ? nextWidth : prev
      );
    }
  }, []);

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

  const handleOpenWriteParadigmForm = useCallback(
    (form: ParadigmFormEntry) => {
      ctrl.handleCloseParadigm();
      router.push(buildParadigmWriteRoute(form));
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

  const emptyComponent = useMemo(() => {
    if (ctrl.paradigmMatches.length > 0) return undefined;
    return (
      <DictionaryEmptyState
        theme={theme}
        canReset={ctrl.isSearching || ctrl.effectiveFilter !== "all"}
        onReset={ctrl.handleResetFilters}
      />
    );
  }, [
    theme,
    ctrl.isSearching,
    ctrl.effectiveFilter,
    ctrl.handleResetFilters,
    ctrl.paradigmMatches.length,
  ]);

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
      <View onLayout={(event) => ctrl.handleListHeaderLayout(event.nativeEvent.layout.height)}>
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
      </View>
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
      ctrl.handleListHeaderLayout,
    ]
  );

  const listFooterComponent = useMemo(
    () => (
      <View collapsable={false}>
        <DictionaryParadigmMatchesSection
          query={ctrl.query}
          matches={ctrl.paradigmMatches}
          theme={theme}
          onSelectMatch={ctrl.handleOpenParadigmMatch}
        />
        <KeyboardScrollSpacer insideTabBar />
      </View>
    ),
    [ctrl.query, ctrl.paradigmMatches, theme, ctrl.handleOpenParadigmMatch]
  );

  return (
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

      <View style={styles.listWrap} onLayout={handleListLayout}>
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
            removeClippedSubviews={
              Platform.OS === "android" && !ctrl.isAlphaMode && !ctrl.isSearching
            }
            contentContainerStyle={[
              styles.listContent,
              showAlphaRail && styles.listContentWithRail,
            ]}
            ListHeaderComponent={listHeaderComponent}
            ListEmptyComponent={emptyComponent}
            ListFooterComponent={listFooterComponent}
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

      <DictionaryOptionsSheet
        visible={isActive && ctrl.optionsVisible}
        sortMode={ctrl.visualSortMode}
        activeFilter={ctrl.effectiveFilter}
        learnedCount={ctrl.counts.learned}
        onChangeSortMode={ctrl.handleChangeSortMode}
        onChangeFilter={ctrl.handleChangeFilter}
        onClose={() => ctrl.setOptionsVisible(false)}
      />

      {isAlphabeticalSortMode(ctrl.visualSortMode) && (
        <AlphabetPickerModal
          visible={isActive && ctrl.alphabetPickerVisible}
          items={ctrl.alphabetIndex}
          activeLetter={ctrl.effectiveActiveLetter}
          sortMode={ctrl.visualSortMode}
          onChangeSortMode={ctrl.handleChangeSortMode}
          onSelectEntry={ctrl.handleJumpToEntry}
          onClose={() => ctrl.setAlphabetPickerVisible(false)}
        />
      )}

      <WordDetailModal
        entry={isActive ? ctrl.selectedEntry : null}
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

      <ParadigmModal
        group={isActive ? (ctrl.selectedParadigm?.group ?? null) : null}
        candidateSentences={isActive ? (ctrl.selectedParadigm?.candidateSentences ?? []) : []}
        backLabel={
          ctrl.selectedParadigm?.returnToEntry
            ? `Terug naar ${ctrl.selectedParadigm.returnToEntry.word.translationNl}`
            : null
        }
        onNavigateBack={
          ctrl.selectedParadigm?.returnToEntry ? ctrl.handleBackFromParadigm : undefined
        }
        onOpenWriteForm={handleOpenWriteParadigmForm}
        onClose={ctrl.handleCloseParadigm}
      />
    </>
  );
}

const styles = StyleSheet.create({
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

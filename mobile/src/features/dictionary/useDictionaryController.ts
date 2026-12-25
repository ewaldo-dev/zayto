import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FlatList } from "react-native";
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useFocusEffect } from "expo-router";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import {
  lessonRepository,
  studyContentRepository,
  wordRepository,
} from "../../core/db/repositories";
import type { DictionaryWordEntry } from "../../core/db/repositories/WordRepository";
import type { VerbConjugationRow, WordRow } from "../../db/schema";
import { suraytAudio } from "../../engine/audio";
import {
  type AlphabetIndexEntry,
  computePreparedCounts,
  DICT_LAYOUT_HEIGHTS,
  DictionaryFilter,
  DictionaryListItem,
  DictionarySortMode,
  filterPreparedEntries,
  isAlphabeticalSortMode,
  getCachedDictionaryView,
  prepareDictionaryEntries,
} from "./dictionaryModel";
import { buildWordDetailContext, type WordDetailContext } from "./wordContextGraph";

function loadWordDetailContext(word: WordRow, catalog: DictionaryWordEntry[]): WordDetailContext {
  const candidateSentences = wordRepository.getCandidateExampleSentences(word);
  return buildWordDetailContext(word, catalog, candidateSentences);
}

/**
 * Manages catalog hydration, cached sort/filter views, Reanimated mode transitions,
 * A-Z quick-jump state, and pure word-detail modal navigation for DictionaryScreen.
 */
export function useDictionaryController(
  flatListRef: React.RefObject<FlatList<DictionaryListItem> | null>
) {
  const [catalog, setCatalog] = useState<DictionaryWordEntry[]>(() =>
    wordRepository.getDictionaryCatalog()
  );
  const [activeLessonOrder, setActiveLessonOrder] = useState<number | null>(() =>
    lessonRepository.getActivePathLessonOrderIndex()
  );
  const progressSignatureRef = useRef<string | null>(null);

  const [query, setQuery] = useState("");
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [activeFilter, setActiveFilter] = useState<DictionaryFilter>("all");
  const [sortMode, setSortMode] = useState<DictionarySortMode>("curriculum");
  const [visualSortMode, setVisualSortMode] = useState<DictionarySortMode>("curriculum");
  const [optionsVisible, setOptionsVisible] = useState(false);
  const [alphabetPickerVisible, setAlphabetPickerVisible] = useState(false);
  const [activeLetter, setActiveLetter] = useState<string | null>(null);

  const sortModeRef = useRef<DictionarySortMode>(sortMode);
  useEffect(() => {
    sortModeRef.current = sortMode;
  }, [sortMode]);
  const retryJumpIndexRef = useRef<number | null>(null);
  const pendingModeRafRef = useRef<number | null>(null);
  const isModeTransitioningRef = useRef(false);

  const listOpacity = useSharedValue(1);
  const listTranslateY = useSharedValue(0);
  const listAnimatedStyle = useAnimatedStyle(() => ({
    opacity: listOpacity.value,
    transform: [{ translateY: listTranslateY.value }],
  }));

  const [selectedEntry, setSelectedEntry] = useState<DictionaryWordEntry | null>(null);
  const [detailHistory, setDetailHistory] = useState<DictionaryWordEntry[]>([]);
  const detailHistoryRef = useRef<DictionaryWordEntry[]>(detailHistory);
  useEffect(() => {
    detailHistoryRef.current = detailHistory;
  }, [detailHistory]);

  const [selectedContext, setSelectedContext] = useState<WordDetailContext | null>(null);
  const [selectedVerb, setSelectedVerb] = useState<WordRow | null>(null);
  const [selectedConjugations, setSelectedConjugations] = useState<VerbConjugationRow[]>([]);

  useFocusEffect(
    useCallback(() => {
      const nextSignature = wordRepository.getDictionaryProgressSignature();
      if (progressSignatureRef.current === null) {
        progressSignatureRef.current = nextSignature;
      } else if (nextSignature !== progressSignatureRef.current) {
        progressSignatureRef.current = nextSignature;
        setCatalog(wordRepository.getDictionaryCatalog());
      }
      setActiveLessonOrder(lessonRepository.getActivePathLessonOrderIndex());
    }, [])
  );

  const preparedCatalog = useMemo(() => prepareDictionaryEntries(catalog), [catalog]);

  const catalogById = useMemo(() => {
    const map = new Map<string, DictionaryWordEntry>();
    for (let i = 0; i < catalog.length; i += 1) {
      map.set(catalog[i].word.id, catalog[i]);
    }
    return map;
  }, [catalog]);

  const counts = useMemo(
    () => computePreparedCounts(preparedCatalog, query),
    [preparedCatalog, query]
  );

  const effectiveFilter: DictionaryFilter =
    activeFilter === "learned" && counts.learned === 0 ? "all" : activeFilter;

  const filteredEntries = useMemo(
    () => filterPreparedEntries(preparedCatalog, query, effectiveFilter),
    [preparedCatalog, query, effectiveFilter]
  );

  const isSearching = query.trim().length > 0;

  const cachedView = useMemo(
    () =>
      getCachedDictionaryView(
        filteredEntries,
        sortMode,
        activeLessonOrder,
        !isSearching,
        isSearching
      ),
    [filteredEntries, sortMode, activeLessonOrder, isSearching]
  );

  const { flatResult, itemLayouts } = cachedView;
  const isAlphaMode = isAlphabeticalSortMode(sortMode);
  const isVisualAlphaMode = isAlphabeticalSortMode(visualSortMode);
  const primaryRowLanguage: "nl" | "surayt" = sortMode === "az_surayt" ? "surayt" : "nl";

  const alphabetIndex = useMemo(
    () => (isAlphaMode && !isSearching ? flatResult.alphabetIndex : []),
    [flatResult.alphabetIndex, isAlphaMode, isSearching]
  );

  const itemLayoutsRef = useRef(itemLayouts);
  useEffect(() => {
    itemLayoutsRef.current = itemLayouts;
  }, [itemLayouts]);
  const effectiveActiveLetter = activeLetter ?? alphabetIndex[0]?.letter ?? null;

  useEffect(() => {
    isModeTransitioningRef.current = false;
    listOpacity.set(withTiming(1, { duration: 170, easing: Easing.out(Easing.cubic) }));
    listTranslateY.set(withTiming(0, { duration: 170, easing: Easing.out(Easing.cubic) }));
  }, [sortMode, listOpacity, listTranslateY]);

  useEffect(() => {
    return () => {
      if (pendingModeRafRef.current !== null) {
        cancelAnimationFrame(pendingModeRafRef.current);
      }
    };
  }, []);

  const handleChangeQuery = useCallback(
    (nextQuery: string) => {
      setQuery(nextQuery);
      flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
    },
    [flatListRef]
  );

  const recordRecentSearch = useCallback((rawTerm: string) => {
    const trimmed = rawTerm.trim();
    if (trimmed.length < 2) return;
    setRecentSearches((prev) => [trimmed, ...prev.filter((t) => t !== trimmed)].slice(0, 5));
  }, []);

  const handleSelectSuggestion = useCallback(
    (term: string) => {
      handleChangeQuery(term);
      recordRecentSearch(term);
    },
    [handleChangeQuery, recordRecentSearch]
  );

  const handleChangeSortMode = useCallback(
    (nextMode: DictionarySortMode) => {
      if (nextMode === visualSortMode && nextMode === sortModeRef.current) return;

      setVisualSortMode(nextMode);
      setActiveLetter(null);
      retryJumpIndexRef.current = null;
      isModeTransitioningRef.current = true;

      listOpacity.set(withTiming(0.35, { duration: 80, easing: Easing.out(Easing.quad) }));
      listTranslateY.set(withTiming(6, { duration: 80, easing: Easing.out(Easing.quad) }));

      if (pendingModeRafRef.current !== null) {
        cancelAnimationFrame(pendingModeRafRef.current);
      }
      pendingModeRafRef.current = requestAnimationFrame(() => {
        pendingModeRafRef.current = null;
        startTransition(() => {
          setSortMode(nextMode);
        });
      });
    },
    [visualSortMode, listOpacity, listTranslateY]
  );

  const handleChangeFilter = useCallback(
    (nextFilter: DictionaryFilter) => {
      flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
      startTransition(() => {
        setActiveFilter(nextFilter);
      });
    },
    [flatListRef]
  );

  const handlePlayAudio = useCallback((entry: DictionaryWordEntry) => {
    suraytAudio.togglePronunciation(
      entry.word.id,
      entry.word.audioUrl,
      1.0,
      entry.word.audioAltUrl
    );
  }, []);

  const handleOpenDetail = useCallback(
    (entry: DictionaryWordEntry) => {
      triggerSelectionHaptic();
      setDetailHistory([]);
      setSelectedEntry(entry);
      setSelectedContext(loadWordDetailContext(entry.word, catalog));
    },
    [catalog]
  );

  const handleSelectRelatedWord = useCallback(
    (wordId: string) => {
      const target = catalogById.get(wordId);
      if (!target) return;
      if (selectedEntry) {
        setDetailHistory((prev) => [...prev, selectedEntry]);
      }
      setSelectedEntry(target);
      setSelectedContext(loadWordDetailContext(target.word, catalog));
    },
    [catalog, catalogById, selectedEntry]
  );

  const handleNavigateBackDetail = useCallback(() => {
    const history = detailHistoryRef.current;
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setDetailHistory(history.slice(0, -1));
    setSelectedEntry(previous);
    setSelectedContext(loadWordDetailContext(previous.word, catalog));
  }, [catalog]);

  const handleCloseDetail = useCallback(() => {
    setSelectedEntry(null);
    setDetailHistory([]);
  }, []);

  const handleOpenConjugations = useCallback((word: WordRow) => {
    setSelectedEntry(null);
    setDetailHistory([]);
    setSelectedConjugations(studyContentRepository.getVerbConjugationsByWordId(word.id));
    setSelectedVerb(word);
  }, []);

  const getItemLayout = useCallback(
    (_data: ArrayLike<DictionaryListItem> | null | undefined, index: number) => {
      const layout = itemLayouts[index];
      if (!layout) {
        return { length: DICT_LAYOUT_HEIGHTS.wordCompact, offset: 0, index };
      }
      return { length: layout.length, offset: layout.offset, index };
    },
    [itemLayouts]
  );

  const handleJumpToEntry = useCallback(
    (entry: AlphabetIndexEntry) => {
      setActiveLetter(entry.letter);
      retryJumpIndexRef.current = null;
      flatListRef.current?.scrollToIndex({
        index: entry.listIndex,
        animated: false,
        viewPosition: 0,
      });
    },
    [flatListRef]
  );

  const handleScrollToIndexFailed = useCallback(
    (info: { index: number; averageItemLength: number }) => {
      const targetOffset =
        itemLayoutsRef.current[info.index]?.offset ??
        Math.max(0, info.averageItemLength * info.index);
      flatListRef.current?.scrollToOffset({ offset: targetOffset, animated: false });

      if (retryJumpIndexRef.current !== info.index) {
        retryJumpIndexRef.current = info.index;
        requestAnimationFrame(() => {
          flatListRef.current?.scrollToIndex({
            index: info.index,
            animated: false,
            viewPosition: 0,
          });
        });
      }
    },
    [flatListRef]
  );

  const viewabilityConfigRef = useRef({ itemVisiblePercentThreshold: 10 });
  const handleViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: { item: DictionaryListItem }[] }) => {
      if (isModeTransitioningRef.current) return;
      const mode = sortModeRef.current;
      if (!isAlphabeticalSortMode(mode) || viewableItems.length === 0) return;

      for (let i = 0; i < viewableItems.length; i += 1) {
        const entry = viewableItems[i]?.item;
        if (!entry) continue;
        if (entry.type === "header" && entry.letter) {
          setActiveLetter((prev) => (prev === entry.letter ? prev : entry.letter!));
          return;
        }
        if (entry.type === "word") {
          const bucket =
            mode === "az_surayt" ? entry.item.alphabetBucket : entry.item.alphabetBucketNl;
          setActiveLetter((prev) => (prev === bucket ? prev : bucket));
          return;
        }
      }
    }
  );

  const handleResetFilters = useCallback(() => {
    triggerSelectionHaptic();
    handleChangeQuery("");
    startTransition(() => {
      setActiveFilter("all");
    });
  }, [handleChangeQuery]);

  return {
    activeLessonOrder,
    query,
    recentSearches,
    effectiveFilter,
    sortMode,
    visualSortMode,
    optionsVisible,
    setOptionsVisible,
    alphabetPickerVisible,
    setAlphabetPickerVisible,
    listAnimatedStyle,
    selectedEntry,
    detailHistory,
    selectedContext,
    selectedVerb,
    setSelectedVerb,
    selectedConjugations,
    counts,
    filteredEntries,
    isSearching,
    flatResult,
    isAlphaMode,
    isVisualAlphaMode,
    primaryRowLanguage,
    alphabetIndex,
    effectiveActiveLetter,
    handleChangeQuery,
    recordRecentSearch,
    handleSelectSuggestion,
    handleChangeSortMode,
    handleChangeFilter,
    handlePlayAudio,
    handleOpenDetail,
    handleSelectRelatedWord,
    handleNavigateBackDetail,
    handleCloseDetail,
    handleOpenConjugations,
    getItemLayout,
    handleJumpToEntry,
    handleScrollToIndexFailed,
    viewabilityConfigRef,
    handleViewableItemsChanged,
    handleResetFilters,
  };
}

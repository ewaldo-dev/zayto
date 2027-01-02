import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FlatList } from "react-native";
import { useFocusEffect } from "expo-router";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import {
  lessonRepository,
  paradigmRepository,
  studyContentRepository,
  wordRepository,
} from "../../core/db/repositories";
import type { ParadigmGroup } from "../../core/db/repositories/ParadigmRepository";
import type { DictionaryWordEntry } from "../../core/db/repositories/WordRepository";
import type { SentenceRow, WordRow } from "../../db/schema";
import { suraytAudio } from "../../engine/audio";
import { buildLegacyParadigmGroup } from "../paradigms/model/legacyParadigmAdapter";
import {
  getCachedParadigmSearchIndex,
  type ParadigmSearchMatch,
  searchParadigmGroups,
} from "../paradigms/model/paradigmSearch";
import {
  type AlphabetIndexEntry,
  computePreparedCounts,
  DICT_LAYOUT_HEIGHTS,
  DictionaryFilter,
  DictionaryListItem,
  filterPreparedEntries,
  isAlphabeticalSortMode,
  getCachedDictionaryView,
  getPrimaryRowLanguage,
  prepareDictionaryEntries,
} from "./dictionaryModel";
import { DEFAULT_ROW_METRICS, DictionaryRowMetrics } from "./dictionaryRowLayout";
import { useDictionaryViewPreferences } from "./hooks/useDictionaryViewPreferences";
import { buildWordDetailContext, type WordDetailContext } from "./wordContextGraph";

export interface SelectedParadigmState {
  group: ParadigmGroup;
  candidateSentences: SentenceRow[];
  returnToEntry: DictionaryWordEntry | null;
  returnDetailHistory: DictionaryWordEntry[];
}

function loadWordDetailContext(word: WordRow, catalog: DictionaryWordEntry[]): WordDetailContext {
  const candidateSentences = wordRepository.getCandidateExampleSentences(word);
  return buildWordDetailContext(word, catalog, candidateSentences);
}

/**
 * Manages catalog hydration, cached sort/filter views, Reanimated mode transitions,
 * A-Z quick-jump state, and pure word-detail modal navigation for DictionaryScreen.
 */
export function useDictionaryController(
  flatListRef: React.RefObject<FlatList<DictionaryListItem> | null>,
  rowMetrics: DictionaryRowMetrics = DEFAULT_ROW_METRICS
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
  const [optionsVisible, setOptionsVisible] = useState(false);
  const [alphabetPickerVisible, setAlphabetPickerVisible] = useState(false);
  const listHeaderHeightRef = useRef(0);

  const {
    activeFilter,
    deferredFilter,
    renderedSortMode,
    visualSortMode,
    activeLetter,
    setActiveLetter,
    sortModeRef,
    isModeTransitioningRef,
    listAnimatedStyle,
    handleChangeSortMode,
    handleChangeFilter,
    resetFilter,
  } = useDictionaryViewPreferences({
    flatListRef,
  });

  const [selectedEntry, setSelectedEntry] = useState<DictionaryWordEntry | null>(null);
  const [detailHistory, setDetailHistory] = useState<DictionaryWordEntry[]>([]);
  const detailHistoryRef = useRef<DictionaryWordEntry[]>(detailHistory);
  useEffect(() => {
    detailHistoryRef.current = detailHistory;
  }, [detailHistory]);

  const [selectedContext, setSelectedContext] = useState<WordDetailContext | null>(null);
  const [selectedParadigm, setSelectedParadigm] = useState<SelectedParadigmState | null>(null);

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
  const viewFilter: DictionaryFilter =
    deferredFilter === "learned" && counts.learned === 0 ? "all" : deferredFilter;

  const filteredEntries = useMemo(
    () => filterPreparedEntries(preparedCatalog, query, viewFilter),
    [preparedCatalog, query, viewFilter]
  );

  const isSearching = query.trim().length > 0;

  const paradigmMatches = useMemo(() => {
    if (!isSearching) return [];
    const entries = paradigmRepository.getAllParadigmsWithForms();
    if (entries.length === 0) return [];
    const index = getCachedParadigmSearchIndex(entries);
    return searchParadigmGroups(index, query, { enforceMinLength: true });
  }, [isSearching, query]);

  const cachedView = useMemo(
    () =>
      getCachedDictionaryView(
        filteredEntries,
        renderedSortMode,
        activeLessonOrder,
        isSearching,
        rowMetrics
      ),
    [filteredEntries, renderedSortMode, activeLessonOrder, isSearching, rowMetrics]
  );

  const { flatResult, itemLayouts } = cachedView;
  const isAlphaMode = isAlphabeticalSortMode(renderedSortMode);
  const primaryRowLanguage = getPrimaryRowLanguage(renderedSortMode);

  const alphabetIndex = useMemo(
    () => (isAlphaMode && !isSearching ? flatResult.alphabetIndex : []),
    [flatResult.alphabetIndex, isAlphaMode, isSearching]
  );

  const effectiveActiveLetter = activeLetter ?? alphabetIndex[0]?.letter ?? null;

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

  const handleOpenConjugations = useCallback(
    (word: WordRow) => {
      const returnToEntry = selectedEntry;
      const returnDetailHistory = detailHistoryRef.current;
      setSelectedEntry(null);
      setDetailHistory([]);
      const group = paradigmRepository.getParadigmGroupByWordId(word.id);
      const resolvedGroup =
        group ??
        buildLegacyParadigmGroup(word, studyContentRepository.getVerbConjugationsByWordId(word.id));
      setSelectedParadigm({
        group: resolvedGroup,
        candidateSentences: paradigmRepository.getTranslatedAudioSentences(),
        returnToEntry,
        returnDetailHistory,
      });
    },
    [selectedEntry]
  );

  const handleOpenParadigmMatch = useCallback((match: ParadigmSearchMatch) => {
    setSelectedEntry(null);
    setDetailHistory([]);
    setSelectedParadigm({
      group: match.group,
      candidateSentences: paradigmRepository.getTranslatedAudioSentences(),
      returnToEntry: null,
      returnDetailHistory: [],
    });
  }, []);

  const handleCloseParadigm = useCallback(() => {
    setSelectedParadigm(null);
  }, []);

  const handleBackFromParadigm = useCallback(() => {
    const previous = selectedParadigm?.returnToEntry ?? null;
    const previousHistory = selectedParadigm?.returnDetailHistory ?? [];
    setSelectedParadigm(null);
    if (previous) {
      setDetailHistory(previousHistory);
      setSelectedEntry(previous);
      setSelectedContext(loadWordDetailContext(previous.word, catalog));
    }
  }, [catalog, selectedParadigm]);

  // A ref: a new height must not render the list again, or measuring could loop.
  const handleListHeaderLayout = useCallback((height: number) => {
    listHeaderHeightRef.current = height;
  }, []);

  // FlatList leaves its header out of these offsets, so a jump to an unrendered row needs it.
  const getItemLayout = useCallback(
    (_data: ArrayLike<DictionaryListItem> | null | undefined, index: number) => {
      const layout = itemLayouts[index];
      if (!layout) {
        return { length: DICT_LAYOUT_HEIGHTS.wordCompact, offset: 0, index };
      }
      return { length: layout.length, offset: layout.offset + listHeaderHeightRef.current, index };
    },
    [itemLayouts]
  );

  const handleJumpToEntry = useCallback(
    (entry: AlphabetIndexEntry) => {
      if (entry.listIndex < 0 || entry.listIndex >= flatResult.items.length) return;
      setActiveLetter(entry.letter);
      flatListRef.current?.scrollToIndex({
        index: entry.listIndex,
        animated: false,
        viewPosition: 0,
      });
    },
    [flatListRef, flatResult.items.length, setActiveLetter]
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
    if (!resetFilter()) return;
    triggerSelectionHaptic();
    handleChangeQuery("");
  }, [resetFilter, handleChangeQuery]);

  return {
    activeLessonOrder,
    query,
    recentSearches,
    effectiveFilter,
    sortMode: renderedSortMode,
    visualSortMode,
    optionsVisible,
    setOptionsVisible,
    alphabetPickerVisible,
    setAlphabetPickerVisible,
    listAnimatedStyle,
    selectedEntry,
    detailHistory,
    selectedContext,
    selectedParadigm,
    paradigmMatches,
    counts,
    filteredEntries,
    isSearching,
    flatResult,
    isAlphaMode,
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
    handleOpenParadigmMatch,
    handleCloseParadigm,
    handleBackFromParadigm,
    getItemLayout,
    handleJumpToEntry,
    handleListHeaderLayout,
    viewabilityConfigRef,
    handleViewableItemsChanged,
    handleResetFilters,
  };
}

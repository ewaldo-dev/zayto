import { useCallback, useMemo, useState } from "react";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { triggerImpactHaptic, triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { navigateBackOrReplace } from "../../../engine/backNavigation";
import {
  AlphabetLetterItem,
  alphabetRepository,
  AlphabetVowelItem,
  speakingProgressRepository,
  wordRepository,
} from "../../../core/db/repositories";
import {
  ALL_ENRICHMENT_WORD_IDS,
  AlphabetLetterFilter,
  AlphabetSortOrder,
  buildVowelHubModel,
  enrichLettersWithDictionaryWords,
  filterAndSortLetters,
  isVariantLetter,
} from "../model/alphabetHubModel";

export type HubTab = "letters" | "vowels";

export interface AlphabetFilterSegment {
  key: AlphabetLetterFilter;
  label: string;
}

/**
 * State and Drizzle repository orchestration for the Alphabet Reference Hub.
 * Keeps AlphabetHubScreen focused purely on layout and visual presentation.
 */
export function useAlphabetHubController() {
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();

  const [activeTab, setActiveTab] = useState<HubTab>(() =>
    tab === "vowels" ? "vowels" : "letters"
  );
  const [filter, setFilter] = useState<AlphabetLetterFilter>("base");
  const [sortOrder, setSortOrder] = useState<AlphabetSortOrder>("syriac");
  const [searchQuery, setSearchQuery] = useState("");
  const [showJoiningInfo, setShowJoiningInfo] = useState(false);
  const [selectedLetter, setSelectedLetter] = useState<AlphabetLetterItem | null>(null);
  const [savedLetterIds, setSavedLetterIds] = useState<Set<string>>(() => readSavedLetterIds());

  const refreshSavedLetters = useCallback(() => {
    setSavedLetterIds(readSavedLetterIds());
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshSavedLetters();
    }, [refreshSavedLetters])
  );

  const allLetters = useMemo<AlphabetLetterItem[]>(() => {
    const rawLetters = alphabetRepository.getAllLetters("syriac");
    const dictWords = wordRepository.getByIds(ALL_ENRICHMENT_WORD_IDS);
    return enrichLettersWithDictionaryWords(rawLetters, dictWords);
  }, []);

  const allVowels = useMemo<AlphabetVowelItem[]>(() => alphabetRepository.getAllVowels(), []);
  const vowelSummary = useMemo(() => buildVowelHubModel(allVowels), [allVowels]);

  const counts = useMemo(() => {
    let base = 0;
    let variants = 0;
    let rightOnly = 0;
    let saved = 0;
    for (const l of allLetters) {
      if (isVariantLetter(l)) variants += 1;
      else base += 1;
      if (l.joiningType === "right_only") rightOnly += 1;
      if (savedLetterIds.has(l.id)) saved += 1;
    }
    return { base, variants, rightOnly, saved };
  }, [allLetters, savedLetterIds]);

  const activeFilter: AlphabetLetterFilter =
    filter === "saved" && counts.saved === 0 ? "base" : filter;

  const visibleLetters = useMemo(
    () =>
      filterAndSortLetters(allLetters, {
        filter: activeFilter,
        query: searchQuery,
        sortOrder,
        savedIds: savedLetterIds,
      }),
    [allLetters, activeFilter, searchQuery, sortOrder, savedLetterIds]
  );

  const filterSegments = useMemo<AlphabetFilterSegment[]>(() => {
    const segments: AlphabetFilterSegment[] = [
      { key: "base", label: `Basis (${counts.base})` },
      { key: "variants", label: `Varianten (${counts.variants})` },
      { key: "right_only", label: `2 vormen (${counts.rightOnly})` },
    ];
    if (counts.saved > 0) {
      segments.push({ key: "saved", label: `Bewaard (${counts.saved})` });
    }
    return segments;
  }, [counts]);

  const toggleSortOrder = useCallback(() => {
    triggerSelectionHaptic();
    setSortOrder((prev) => (prev === "syriac" ? "latin" : "syriac"));
  }, []);

  const toggleSavedLetter = useCallback((letterId: string) => {
    triggerSelectionHaptic();
    speakingProgressRepository.togglePinned(letterId, "letter");
    setSavedLetterIds(readSavedLetterIds());
  }, []);

  const selectFilter = useCallback((nextFilter: AlphabetLetterFilter) => {
    triggerSelectionHaptic();
    setSearchQuery("");
    setFilter(nextFilter);
  }, []);

  const openPractice = useCallback(() => {
    triggerImpactHaptic("light");
    const focusParam = activeTab === "vowels" ? "vowels" : "letters";
    router.push({ pathname: "/alphabet/practice", params: { focus: focusParam } });
  }, [activeTab, router]);

  const openVowelsTab = useCallback(() => {
    triggerSelectionHaptic();
    setSelectedLetter(null);
    setActiveTab("vowels");
  }, []);

  const openLetterWrite = useCallback(
    (letter: AlphabetLetterItem) => {
      triggerImpactHaptic("light");
      setSelectedLetter(null);
      router.push({ pathname: "/alphabet/write", params: { letterId: letter.id } });
    },
    [router]
  );

  const goBack = useCallback(() => {
    navigateBackOrReplace(router, "/(tabs)/learn");
  }, [router]);

  return {
    activeTab,
    setActiveTab,
    activeFilter,
    selectFilter,
    sortOrder,
    toggleSortOrder,
    searchQuery,
    setSearchQuery,
    showJoiningInfo,
    setShowJoiningInfo,
    selectedLetter,
    setSelectedLetter,
    allLetters,
    allVowels,
    vowelSummary,
    counts,
    visibleLetters,
    filterSegments,
    savedLetterIds,
    toggleSavedLetter,
    openPractice,
    openLetterWrite,
    openVowelsTab,
    goBack,
  };
}

function readSavedLetterIds(): Set<string> {
  const states = speakingProgressRepository.getStatesByKinds(["letter"]);
  const ids = new Set<string>();
  for (const [itemId, record] of Object.entries(states)) {
    if (record.pinned) {
      ids.add(itemId);
    }
  }
  return ids;
}

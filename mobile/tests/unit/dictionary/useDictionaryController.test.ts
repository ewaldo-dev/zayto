import { act, renderHook } from "@testing-library/react-native";
import { useDictionaryController } from "../../../src/features/dictionary/useDictionaryController";
import type { UserPreferences } from "../../../src/core/preferences/userPreferencesModel";
import { useAppStore } from "../../../src/store/useAppStore";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

let mockDeferredFilterImpl: ((value: unknown) => unknown) | null = null;
const mockUpdateUserPreferences = jest.fn();
const mockFilterPreparedEntries = jest.fn((..._args: unknown[]) => []);

jest.mock("react", () => {
  const actual = jest.requireActual("react");
  return {
    ...actual,
    useDeferredValue: (value: unknown) =>
      mockDeferredFilterImpl ? mockDeferredFilterImpl(value) : actual.useDeferredValue(value),
  };
});

jest.mock("expo-router", () => ({
  useFocusEffect: jest.fn(),
}));

jest.mock("../../../src/core/preferences/userPreferencesActions", () => ({
  updateUserPreferences: (...args: unknown[]) => mockUpdateUserPreferences(...args),
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    togglePronunciation: jest.fn(),
  },
}));

const mockGetVerbConjugationsByWordId = jest.fn<unknown[], unknown[]>(() => []);
const mockGetParadigmGroupByWordId = jest.fn<unknown, unknown[]>();
const mockGetAllParadigmsWithForms = jest.fn<unknown[], unknown[]>(() => []);
const mockGetTranslatedAudioSentences = jest.fn<unknown[], unknown[]>(() => []);
const mockGetDictionaryCatalog = jest.fn<unknown[], unknown[]>(() => []);

jest.mock("../../../src/core/db/repositories", () => ({
  lessonRepository: {
    getActivePathLessonOrderIndex: () => 1,
  },
  paradigmRepository: {
    getAllParadigmsWithForms: (...args: unknown[]) => mockGetAllParadigmsWithForms(...args),
    getParadigmGroupByWordId: (...args: unknown[]) => mockGetParadigmGroupByWordId(...args),
    getTranslatedAudioSentences: (...args: unknown[]) => mockGetTranslatedAudioSentences(...args),
  },
  studyContentRepository: {
    getVerbConjugationsByWordId: (...args: unknown[]) => mockGetVerbConjugationsByWordId(...args),
  },
  wordRepository: {
    getDictionaryCatalog: (...args: unknown[]) => mockGetDictionaryCatalog(...args),
    getDictionaryProgressSignature: () => "sig",
    getCandidateExampleSentences: () => [],
  },
}));

jest.mock("../../../src/features/dictionary/dictionaryModel", () => {
  const actual = jest.requireActual("../../../src/features/dictionary/dictionaryModel");
  return {
    ...actual,
    computePreparedCounts: () => ({ learned: 1, total: 0 }),
    filterPreparedEntries: (...args: unknown[]) => mockFilterPreparedEntries(...args),
  };
});

function createHarness() {
  const scrollToOffset = jest.fn();
  return {
    flatListRef: { current: { scrollToOffset } } as never,
    scrollToOffset,
  };
}

describe("useDictionaryController view preference wiring", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDeferredFilterImpl = null;
    useAppStore.setState({ dictionarySortMode: "curriculum", dictionaryFilter: "all" });
    mockUpdateUserPreferences.mockImplementation((patch: Partial<UserPreferences>) => {
      useAppStore.getState().applyUserPreferences(patch);
      return true;
    });
  });

  test("keeps heavy filtering on the deferred filter while the sheet sees the persisted filter", async () => {
    mockDeferredFilterImpl = () => "all";
    const { flatListRef } = createHarness();
    const { result, rerender } = await renderHook(() => useDictionaryController(flatListRef));
    mockFilterPreparedEntries.mockClear();

    await act(async () => {
      result.current.handleChangeFilter("learned");
    });

    expect(useAppStore.getState().dictionaryFilter).toBe("learned");
    expect(mockFilterPreparedEntries).not.toHaveBeenCalled();

    mockDeferredFilterImpl = (value) => value;
    await rerender({});
    expect(mockFilterPreparedEntries).toHaveBeenCalledTimes(1);
    expect(mockFilterPreparedEntries.mock.calls[0]?.[2]).toBe("learned");
  });

  test("counts the list header in the offsets and ignores a jump outside the list", async () => {
    const { prepareDictionaryEntries } = jest.requireActual(
      "../../../src/features/dictionary/dictionaryModel"
    );
    mockFilterPreparedEntries.mockReturnValue(
      prepareDictionaryEntries([
        {
          word: SAMPLE_WORDS[0],
          lessonTitleNl: null,
          lessonOrderIndex: 1,
          lessons: [],
          learningState: "new",
          repetitions: 0,
          hasConjugations: false,
        },
      ])
    );
    const scrollToIndex = jest.fn();
    const flatListRef = { current: { scrollToIndex, scrollToOffset: jest.fn() } } as never;
    const { result } = await renderHook(() => useDictionaryController(flatListRef));
    const before = result.current.getItemLayout(null, 1).offset;

    await act(async () => {
      result.current.handleListHeaderLayout(58);
    });
    expect(result.current.getItemLayout(null, 1).offset).toBe(before + 58);

    await act(async () => {
      result.current.handleJumpToEntry({ letter: "B", label: "B", listIndex: 99 } as never);
    });
    expect(scrollToIndex).not.toHaveBeenCalled();
    mockFilterPreparedEntries.mockReturnValue([]);
  });

  test("does not clear the query or scroll when resetting the filter fails", async () => {
    const { flatListRef, scrollToOffset } = createHarness();
    const { result } = await renderHook(() => useDictionaryController(flatListRef));

    await act(async () => {
      result.current.handleChangeQuery("hallo");
    });
    mockUpdateUserPreferences.mockReturnValueOnce(false);
    scrollToOffset.mockClear();

    await act(async () => {
      result.current.handleResetFilters();
    });

    expect(result.current.query).toBe("hallo");
    expect(scrollToOffset).not.toHaveBeenCalled();
    expect(useAppStore.getState().dictionaryFilter).toBe("all");
  });

  test("opens paradigms from word detail, falls back per word to verb_conjugations, and searches forms >= 2 chars", async () => {
    mockGetAllParadigmsWithForms.mockReturnValue([
      {
        paradigm: {
          id: "par_fixed_was",
          kind: "fixed",
          nameNl: "was, waren",
          root: null,
          stem: null,
          tense: null,
          noteNl: null,
          orderIndex: 1,
        },
        forms: [
          {
            paradigmId: "par_fixed_was",
            person: "3pl",
            suraytLat: "wayne",
            suraytSerto: "ܘܰܝܢܶܗ",
            translationNl: "zij waren",
            origin: "source",
            wordId: null,
            orderIndex: 1,
            audioUrl: null,
            audioAltUrl: null,
          },
        ],
      },
    ]);
    mockGetParadigmGroupByWordId.mockReturnValue(null);
    mockGetVerbConjugationsByWordId.mockReturnValue([
      {
        id: 1,
        wordId: SAMPLE_WORDS[0].id,
        tense: "present",
        person: "1sg",
        suraytLat: "kozanno",
        suraytSerto: "ܟܳܐܙܰܢܢܐ",
      },
    ]);

    const { flatListRef } = createHarness();
    const { result } = await renderHook(() => useDictionaryController(flatListRef));

    // 1-char query skips paradigm footer search
    await act(async () => {
      result.current.handleChangeQuery("w");
    });
    expect(result.current.paradigmMatches).toEqual([]);

    // >= 2 chars finds form even when word_id is null
    await act(async () => {
      result.current.handleChangeQuery("wayne");
    });
    expect(result.current.paradigmMatches).toHaveLength(1);
    expect(result.current.paradigmMatches[0].group.id).toBe("par_fixed_was");

    // Per-word fallback to legacy verb_conjugations when paradigmRepository returns null
    const entry = {
      word: SAMPLE_WORDS[0],
      lessonTitleNl: null,
      lessonOrderIndex: 1,
      lessons: [],
      learningState: "new" as const,
      repetitions: 0,
      hasConjugations: true,
    };
    await act(async () => {
      result.current.handleOpenDetail(entry);
    });
    await act(async () => {
      result.current.handleOpenConjugations(SAMPLE_WORDS[0]);
    });
    expect(result.current.selectedParadigm?.group.id).toBe(`legacy_${SAMPLE_WORDS[0].id}`);
    expect(result.current.selectedParadigm?.returnToEntry?.word.id).toBe(SAMPLE_WORDS[0].id);

    // Back from ParadigmModal reopens the previous WordDetailModal
    await act(async () => {
      result.current.handleBackFromParadigm();
    });
    expect(result.current.selectedParadigm).toBeNull();
    expect(result.current.selectedEntry?.word.id).toBe(SAMPLE_WORDS[0].id);
  });

  test("preserves word detail history across Word A -> Word B -> Alle vormen -> Terug and loads paradigms lazily on first search", async () => {
    mockGetAllParadigmsWithForms.mockClear();
    mockGetAllParadigmsWithForms.mockReturnValue([
      {
        paradigm: {
          id: "par_fixed_was",
          kind: "fixed",
          nameNl: "was, waren",
          root: null,
          stem: null,
          tense: null,
          noteNl: null,
          orderIndex: 1,
        },
        forms: [
          {
            paradigmId: "par_fixed_was",
            person: "3pl",
            suraytLat: "wayne",
            suraytSerto: "ܘܰܝܢܶܗ",
            translationNl: "zij waren",
            origin: "source",
            wordId: null,
            orderIndex: 1,
            audioUrl: null,
            audioAltUrl: null,
          },
        ],
      },
    ]);
    mockGetParadigmGroupByWordId.mockReturnValue(null);
    mockGetVerbConjugationsByWordId.mockReturnValue([]);

    const entryA = {
      word: SAMPLE_WORDS[0],
      lessonTitleNl: null,
      lessonOrderIndex: 1,
      lessons: [],
      learningState: "new" as const,
      repetitions: 0,
      hasConjugations: true,
    };
    const entryB = {
      word: SAMPLE_WORDS[1],
      lessonTitleNl: null,
      lessonOrderIndex: 1,
      lessons: [],
      learningState: "new" as const,
      repetitions: 0,
      hasConjugations: true,
    };
    mockGetDictionaryCatalog.mockReturnValueOnce([entryA, entryB]);

    const { flatListRef } = createHarness();
    const { result } = await renderHook(() => useDictionaryController(flatListRef));

    // Lazy: does not query paradigms on initial mount before any search
    expect(mockGetAllParadigmsWithForms).not.toHaveBeenCalled();

    // First search synchronously returns paradigmMatches without empty-state flash
    await act(async () => {
      result.current.handleChangeQuery("wayne");
    });
    expect(result.current.filteredEntries).toEqual([]);
    expect(result.current.paradigmMatches).toHaveLength(1);
    expect(result.current.paradigmMatches[0].group.id).toBe("par_fixed_was");

    // Word A -> related Word B -> Alle vormen -> Terug naar Word B keeps Word A in history
    await act(async () => {
      result.current.handleOpenDetail(entryA);
    });
    await act(async () => {
      result.current.handleSelectRelatedWord(SAMPLE_WORDS[1].id);
    });
    expect(result.current.detailHistory.map((e) => e.word.id)).toEqual([SAMPLE_WORDS[0].id]);

    await act(async () => {
      result.current.handleOpenConjugations(SAMPLE_WORDS[1]);
    });
    await act(async () => {
      result.current.handleBackFromParadigm();
    });
    expect(result.current.selectedEntry?.word.id).toBe(SAMPLE_WORDS[1].id);
    expect(result.current.detailHistory.map((e) => e.word.id)).toEqual([SAMPLE_WORDS[0].id]);
  });
});

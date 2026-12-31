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

jest.mock("../../../src/core/db/repositories", () => ({
  lessonRepository: {
    getActivePathLessonOrderIndex: () => 1,
  },
  studyContentRepository: {
    getVerbConjugationsByWordId: jest.fn(() => []),
  },
  wordRepository: {
    getDictionaryCatalog: () => [],
    getDictionaryProgressSignature: () => "sig",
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
});

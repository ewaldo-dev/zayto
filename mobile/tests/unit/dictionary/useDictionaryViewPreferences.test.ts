import { act, renderHook } from "@testing-library/react-native";
import { useDictionaryViewPreferences } from "../../../src/features/dictionary/hooks/useDictionaryViewPreferences";
import type { UserPreferences } from "../../../src/core/preferences/userPreferencesModel";
import { useAppStore } from "../../../src/store/useAppStore";

let mockDeferredFilterImpl: ((value: unknown) => unknown) | null = null;

jest.mock("react", () => {
  const actual = jest.requireActual("react");
  return {
    ...actual,
    useDeferredValue: (value: unknown) =>
      mockDeferredFilterImpl ? mockDeferredFilterImpl(value) : actual.useDeferredValue(value),
  };
});

const mockUpdateUserPreferences = jest.fn();

jest.mock("../../../src/core/preferences/userPreferencesActions", () => ({
  updateUserPreferences: (...args: unknown[]) => mockUpdateUserPreferences(...args),
}));

function readAnimatedStyle(style: unknown) {
  return style as { opacity: number; transform: { translateY: number }[] };
}

function createHarness() {
  const scrollToOffset = jest.fn();
  const flatListRef = {
    current: { scrollToOffset },
  } as never;
  const onResetListNavigation = jest.fn();
  return { flatListRef, scrollToOffset, onResetListNavigation };
}

describe("useDictionaryViewPreferences", () => {
  let rafQueue: Array<{ id: number; callback: (time: number) => void }>;
  let nextRafId: number;
  let rafSpy: jest.SpyInstance;
  let cancelRafSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDeferredFilterImpl = null;
    rafQueue = [];
    nextRafId = 1;
    rafSpy = jest
      .spyOn(global, "requestAnimationFrame")
      .mockImplementation((callback: (time: number) => void) => {
        const id = nextRafId++;
        rafQueue.push({ id, callback });
        return id;
      });
    cancelRafSpy = jest.spyOn(global, "cancelAnimationFrame").mockImplementation(() => undefined);
    useAppStore.setState({ dictionarySortMode: "curriculum", dictionaryFilter: "all" });
    mockUpdateUserPreferences.mockImplementation(
      (patch: Partial<UserPreferences>) => {
        useAppStore.getState().applyUserPreferences(patch);
        return true;
      }
    );
  });

  afterEach(() => {
    rafSpy.mockRestore();
    cancelRafSpy.mockRestore();
  });

  test("a failed sort write fully recovers to the canonical store mode with visible list", async () => {
    mockUpdateUserPreferences.mockReturnValue(false);
    const { flatListRef, onResetListNavigation } = createHarness();
    const { result } = await renderHook(() =>
      useDictionaryViewPreferences({ flatListRef, onResetListNavigation })
    );

    await act(async () => {
      result.current.handleChangeSortMode("az_nl");
    });

    expect(result.current.visualSortMode).toBe("curriculum");
    expect(result.current.renderedSortMode).toBe("curriculum");
    expect(result.current.isModeTransitioningRef.current).toBe(false);
    expect(readAnimatedStyle(result.current.listAnimatedStyle).opacity).toBe(1);
    expect(readAnimatedStyle(result.current.listAnimatedStyle).transform).toEqual([{ translateY: 0 }]);
  });

  test("recovery after an interrupted transition syncs to the canonical store mode", async () => {
    const { flatListRef, onResetListNavigation } = createHarness();
    const { result } = await renderHook(() =>
      useDictionaryViewPreferences({ flatListRef, onResetListNavigation })
    );

    await act(async () => {
      result.current.handleChangeSortMode("az_nl");
    });
    expect(result.current.visualSortMode).toBe("az_nl");
    expect(useAppStore.getState().dictionarySortMode).toBe("az_nl");
    expect(result.current.isModeTransitioningRef.current).toBe(true);

    mockUpdateUserPreferences.mockReturnValueOnce(false);
    await act(async () => {
      result.current.handleChangeSortMode("curriculum");
    });

    expect(result.current.visualSortMode).toBe("az_nl");
    expect(result.current.renderedSortMode).toBe("az_nl");
    expect(result.current.isModeTransitioningRef.current).toBe(false);
    expect(readAnimatedStyle(result.current.listAnimatedStyle).opacity).toBe(1);
    expect(cancelRafSpy).toHaveBeenCalled();
    expect(rafQueue).toHaveLength(1);
  });

  test("commits the rendered sort mode on the RAF callback with a transition", async () => {
    const { flatListRef, onResetListNavigation } = createHarness();
    const { result, rerender } = await renderHook(() =>
      useDictionaryViewPreferences({ flatListRef, onResetListNavigation })
    );

    await act(async () => {
      result.current.handleChangeSortMode("az_nl");
    });
    expect(result.current.renderedSortMode).toBe("curriculum");
    expect(readAnimatedStyle(result.current.listAnimatedStyle).opacity).toBe(0.35);

    const pending = rafQueue.shift();
    expect(pending).toBeDefined();
    await act(async () => {
      pending!.callback(16);
    });
    await rerender({});
    expect(result.current.renderedSortMode).toBe("az_nl");
    expect(result.current.isModeTransitioningRef.current).toBe(false);
    expect(readAnimatedStyle(result.current.listAnimatedStyle).opacity).toBe(1);
  });

  test("filter writes persist before scrolling and leave everything unchanged on failure", async () => {
    const { flatListRef, scrollToOffset, onResetListNavigation } = createHarness();
    const { result } = await renderHook(() =>
      useDictionaryViewPreferences({ flatListRef, onResetListNavigation })
    );

    mockUpdateUserPreferences.mockReturnValueOnce(false);
    let changed = true;
    await act(async () => {
      changed = result.current.handleChangeFilter("learned");
    });
    expect(changed).toBe(false);
    expect(scrollToOffset).not.toHaveBeenCalled();
    expect(useAppStore.getState().dictionaryFilter).toBe("all");

    await act(async () => {
      changed = result.current.handleChangeFilter("learned");
    });
    expect(changed).toBe(true);
    expect(scrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: false });
    expect(useAppStore.getState().dictionaryFilter).toBe("learned");
    expect(result.current.activeFilter).toBe("learned");
    expect(result.current.deferredFilter).toBe("learned");
  });

  test("keeps the selected filter separate from the deferred view filter", async () => {
    mockDeferredFilterImpl = () => "all";
    const { flatListRef, onResetListNavigation } = createHarness();
    const { result, rerender } = await renderHook(() =>
      useDictionaryViewPreferences({ flatListRef, onResetListNavigation })
    );

    await act(async () => {
      result.current.handleChangeFilter("learned");
    });
    expect(result.current.activeFilter).toBe("learned");
    expect(result.current.deferredFilter).toBe("all");

    mockDeferredFilterImpl = (value) => value;
    await rerender({});
    expect(result.current.deferredFilter).toBe("learned");
  });

  test("resetFilter reports write failure so callers do not clear the query", async () => {
    useAppStore.setState({ dictionaryFilter: "learned" });
    mockUpdateUserPreferences.mockReturnValueOnce(false);
    const { flatListRef, onResetListNavigation } = createHarness();
    const { result } = await renderHook(() =>
      useDictionaryViewPreferences({ flatListRef, onResetListNavigation })
    );

    let reset = true;
    await act(async () => {
      reset = result.current.resetFilter();
    });
    expect(reset).toBe(false);
    expect(useAppStore.getState().dictionaryFilter).toBe("learned");

    await act(async () => {
      reset = result.current.resetFilter();
    });
    expect(reset).toBe(true);
    expect(useAppStore.getState().dictionaryFilter).toBe("all");
  });
});

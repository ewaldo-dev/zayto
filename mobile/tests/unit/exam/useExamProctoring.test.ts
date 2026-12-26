import { AppState, Dimensions, Keyboard } from "react-native";
import { act, renderHook } from "@testing-library/react-native";
import {
  classifyWindowResize,
  useExamProctoring,
} from "../../../src/features/exam/hooks/useExamProctoring";

describe("classifyWindowResize", () => {
  it("allows 90-degree tablet rotation from portrait to landscape", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 1280, height: 800 }, false, {
        width: 1280,
        height: 800,
      })
    ).toBe("rotation");
  });

  it("allows rotation with minor system bar inset differences", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 1280, height: 740 }, false, {
        width: 1280,
        height: 800,
      })
    ).toBe("rotation");
  });

  it("allows Android adjustResize rotation while soft keyboard is open", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 1280, height: 500 }, true, {
        width: 1280,
        height: 800,
      })
    ).toBe("rotation");
  });

  it("allows exiting split-screen into a rotated fullscreen orientation", () => {
    expect(
      classifyWindowResize({ width: 400, height: 1280 }, { width: 1280, height: 800 }, false, {
        width: 1280,
        height: 800,
      })
    ).toBe("rotation");
  });

  it("immediately blocks landscape side-by-side split-screen", () => {
    expect(
      classifyWindowResize({ width: 1280, height: 800 }, { width: 630, height: 800 }, false, {
        width: 1280,
        height: 800,
      })
    ).toBe("split_immediate");
  });

  it("immediately blocks portrait side-by-side split-screen", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 400, height: 1280 }, false, {
        width: 800,
        height: 1280,
      })
    ).toBe("split_immediate");
  });

  it("immediately blocks asymmetric 800x800 split-screen on a landscape tablet", () => {
    expect(
      classifyWindowResize({ width: 1280, height: 800 }, { width: 800, height: 800 }, false, {
        width: 1280,
        height: 800,
      })
    ).toBe("split_immediate");
  });

  it("uses grace timer for stacked split-screen when keyboard is closed", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 800, height: 620 }, false, {
        width: 800,
        height: 1280,
      })
    ).toBe("split_grace");
  });

  it("ignores height shrink when soft keyboard is open", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 800, height: 700 }, true, {
        width: 800,
        height: 1280,
      })
    ).toBe("normal");
  });

  it("handles fallback rotation without screen dimensions", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 1280, height: 800 }, true)
    ).toBe("rotation");
  });

  it("treats small layout fluctuations within thresholds as normal", () => {
    expect(
      classifyWindowResize({ width: 800, height: 1280 }, { width: 800, height: 1240 }, false, {
        width: 800,
        height: 1280,
      })
    ).toBe("normal");
  });
});

describe("useExamProctoring hook", () => {
  let dimListener:
    | ((ev: {
        window: { width: number; height: number; scale: number; fontScale: number };
        screen: { width: number; height: number; scale: number; fontScale: number };
      }) => void)
    | null = null;
  let appStateListener: ((state: string) => void) | null = null;

  beforeEach(() => {
    jest.useFakeTimers();
    dimListener = null;
    appStateListener = null;

    jest.spyOn(Dimensions, "get").mockReturnValue({
      width: 800,
      height: 1280,
      scale: 2,
      fontScale: 1,
    });
    jest.spyOn(Dimensions, "addEventListener").mockImplementation((_type, handler) => {
      dimListener = handler as typeof dimListener;
      return { remove: jest.fn() };
    });
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
      appStateListener = handler as typeof appStateListener;
      return { remove: jest.fn() };
    });
    jest.spyOn(Keyboard, "metrics").mockReturnValue(undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("blocks split_immediate on Dimensions change, unblocks on rotation, and derives false when inactive", async () => {
    const onReplace = jest.fn();
    const onStrike = jest.fn();
    const onAbort = jest.fn();

    const { result, rerender } = await renderHook(
      ({ active }: { active: boolean }) =>
        useExamProctoring({
          active,
          onReplaceCurrentQuestion: onReplace,
          onBackgroundStrike: onStrike,
          onConfirmAbort: onAbort,
        }),
      { initialProps: { active: true } }
    );

    expect(result.current.isSplitScreenBlocked).toBe(false);

    await act(async () => {
      dimListener?.({
        window: { width: 400, height: 1280, scale: 2, fontScale: 1 },
        screen: { width: 800, height: 1280, scale: 2, fontScale: 1 },
      });
    });

    expect(result.current.isSplitScreenBlocked).toBe(true);
    expect(onReplace).toHaveBeenCalledTimes(1);

    // Rotate to fullscreen landscape -> unblocks cleanly
    await act(async () => {
      dimListener?.({
        window: { width: 1280, height: 800, scale: 2, fontScale: 1 },
        screen: { width: 1280, height: 800, scale: 2, fontScale: 1 },
      });
    });
    expect(result.current.isSplitScreenBlocked).toBe(false);

    // Background strike triggers privacy shield and callback
    await act(async () => {
      appStateListener?.("background");
    });
    expect(result.current.isPrivacyShielded).toBe(true);
    expect(onStrike).toHaveBeenCalledTimes(1);

    // Flipping active -> false immediately clears derived shield/block flags
    await rerender({ active: false });
    expect(result.current.isPrivacyShielded).toBe(false);
    expect(result.current.isSplitScreenBlocked).toBe(false);
  });

  it("blocks after 350ms split_grace timer when keyboard is closed", async () => {
    const onReplace = jest.fn();
    const { result } = await renderHook(() =>
      useExamProctoring({
        active: true,
        onReplaceCurrentQuestion: onReplace,
        onBackgroundStrike: jest.fn(),
        onConfirmAbort: jest.fn(),
      })
    );

    await act(async () => {
      dimListener?.({
        window: { width: 800, height: 600, scale: 2, fontScale: 1 },
        screen: { width: 800, height: 1280, scale: 2, fontScale: 1 },
      });
    });
    expect(result.current.isSplitScreenBlocked).toBe(false);

    await act(async () => {
      jest.advanceTimersByTime(360);
    });
    expect(result.current.isSplitScreenBlocked).toBe(true);
    expect(onReplace).toHaveBeenCalledTimes(1);
  });

  it("resets sticky shield states across active true -> false -> true and invokes onShieldActivated", async () => {
    const onShieldActivated = jest.fn();
    const { result, rerender } = await renderHook(
      ({ active }: { active: boolean }) =>
        useExamProctoring({
          active,
          onReplaceCurrentQuestion: jest.fn(),
          onBackgroundStrike: jest.fn(),
          onConfirmAbort: jest.fn(),
          onShieldActivated,
        }),
      { initialProps: { active: true } }
    );

    await act(async () => {
      appStateListener?.("inactive");
    });
    expect(result.current.isPrivacyShielded).toBe(true);
    expect(onShieldActivated).toHaveBeenCalledTimes(1);

    await rerender({ active: false });
    expect(result.current.isPrivacyShielded).toBe(false);

    // Re-activating must start clean without inheriting previous shield state
    await rerender({ active: true });
    expect(result.current.isPrivacyShielded).toBe(false);
    expect(result.current.isSplitScreenBlocked).toBe(false);
  });

  it("does not re-register native listeners when callback references change", async () => {
    const dimSpy = Dimensions.addEventListener as jest.Mock;
    const appSpy = AppState.addEventListener as jest.Mock;

    const { rerender } = await renderHook(
      ({ tick }: { tick: number }) =>
        useExamProctoring({
          active: true,
          onReplaceCurrentQuestion: () => void tick,
          onBackgroundStrike: () => void tick,
          onConfirmAbort: () => void tick,
          onShieldActivated: () => void tick,
        }),
      { initialProps: { tick: 0 } }
    );

    const initialDimCalls = dimSpy.mock.calls.length;
    const initialAppCalls = appSpy.mock.calls.length;

    await rerender({ tick: 1 });
    await rerender({ tick: 2 });

    expect(dimSpy.mock.calls.length).toBe(initialDimCalls);
    expect(appSpy.mock.calls.length).toBe(initialAppCalls);
  });
});

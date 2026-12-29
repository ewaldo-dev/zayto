import React from "react";
import { StyleSheet, ViewStyle } from "react-native";
import { act, render, renderHook } from "@testing-library/react-native";
import { cancelAnimation, useReducedMotion, withTiming } from "react-native-reanimated";
import {
  computeScrollOverflowHintVisible,
  SCROLL_OVERFLOW_HINT_HIDE_THRESHOLD,
  SCROLL_OVERFLOW_HINT_SHOW_THRESHOLD,
  ScrollOverflowHint,
  useScrollOverflowHint,
} from "../../../src/components/suryoye-ui/layout/ScrollOverflowHint";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("react-native-svg", () => {
  const mockSvgComponent = () => null;
  return {
    __esModule: true,
    default: mockSvgComponent,
    Defs: mockSvgComponent,
    LinearGradient: mockSvgComponent,
    Rect: mockSvgComponent,
    Stop: mockSvgComponent,
  };
});

describe("ScrollOverflowHint", () => {
  beforeEach(() => {
    useAppStore.setState({ themeMode: "light" });
    jest.mocked(useReducedMotion).mockReturnValue(false);
    jest.mocked(withTiming).mockClear();
    jest.mocked(cancelAnimation).mockClear();
  });

  describe("computeScrollOverflowHintVisible", () => {
    test("returns false for unmeasured or non-overflowing content", () => {
      expect(
        computeScrollOverflowHintVisible({
          viewportHeight: 0,
          contentHeight: 400,
          scrollOffsetY: 0,
          wasVisible: false,
        })
      ).toBe(false);
      expect(
        computeScrollOverflowHintVisible({
          viewportHeight: 200,
          contentHeight: 0,
          scrollOffsetY: 0,
          wasVisible: true,
        })
      ).toBe(false);
      expect(
        computeScrollOverflowHintVisible({
          viewportHeight: 200,
          contentHeight: 200 + SCROLL_OVERFLOW_HINT_HIDE_THRESHOLD,
          scrollOffsetY: 0,
          wasVisible: false,
        })
      ).toBe(false);
    });

    test("applies hysteresis band (12dp hide, 32dp show) to prevent bounce flicker", () => {
      // viewport 200, content 300 -> maxScrollY = 100
      // distance = 100 >= 32 -> shows
      expect(
        computeScrollOverflowHintVisible({
          viewportHeight: 200,
          contentHeight: 300,
          scrollOffsetY: 0,
          wasVisible: false,
        })
      ).toBe(true);

      // distance = 20 (inside deadband 12..32): stays visible if already visible
      expect(
        computeScrollOverflowHintVisible({
          viewportHeight: 200,
          contentHeight: 300,
          scrollOffsetY: 80,
          wasVisible: true,
        })
      ).toBe(true);

      // distance = 20 (inside deadband 12..32): stays hidden if already hidden
      expect(
        computeScrollOverflowHintVisible({
          viewportHeight: 200,
          contentHeight: 300,
          scrollOffsetY: 80,
          wasVisible: false,
        })
      ).toBe(false);

      // distance = 12 <= hideThreshold -> hides
      expect(
        computeScrollOverflowHintVisible({
          viewportHeight: 200,
          contentHeight: 300,
          scrollOffsetY: 88,
          wasVisible: true,
        })
      ).toBe(false);

      // distance = 32 >= showThreshold -> shows again
      expect(
        computeScrollOverflowHintVisible({
          viewportHeight: 200,
          contentHeight: 300,
          scrollOffsetY: 68,
          wasVisible: false,
        })
      ).toBe(true);
    });

    test("clamps negative and past-end overscroll offsets safely", () => {
      expect(
        computeScrollOverflowHintVisible({
          viewportHeight: 200,
          contentHeight: 300,
          scrollOffsetY: -40,
          wasVisible: false,
        })
      ).toBe(true);
      expect(
        computeScrollOverflowHintVisible({
          viewportHeight: 200,
          contentHeight: 300,
          scrollOffsetY: 250,
          wasVisible: true,
        })
      ).toBe(false);
    });

    test("exposes expected 12/32 thresholds", () => {
      expect(SCROLL_OVERFLOW_HINT_HIDE_THRESHOLD).toBe(12);
      expect(SCROLL_OVERFLOW_HINT_SHOW_THRESHOLD).toBe(32);
    });
  });

  describe("useScrollOverflowHint", () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test("preserves contentHeight across resetKey changes so equal-height swaps stay visible", async () => {
      const { result, rerender } = await renderHook(
        ({ resetKey }: { resetKey: string }) => useScrollOverflowHint({ enabled: true, resetKey }),
        { initialProps: { resetKey: "word_a" } }
      );

      await act(() => {
        result.current.onLayout({
          nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 200 } },
        } as never);
        result.current.onContentSizeChange(320, 400);
      });
      expect(result.current.isHintVisible).toBe(true);

      // Scroll to bottom so hint hides
      await act(() => {
        result.current.onScroll({
          nativeEvent: {
            contentOffset: { x: 0, y: 195 },
            layoutMeasurement: { width: 320, height: 200 },
            contentSize: { width: 320, height: 400 },
          },
        } as never);
      });
      expect(result.current.isHintVisible).toBe(false);

      // Switch to an equal-height item (onContentSizeChange will NOT re-fire)
      await rerender({ resetKey: "word_b" });
      await act(() => {
        jest.runOnlyPendingTimers();
      });
      expect(result.current.isHintVisible).toBe(true);
    });

    test("does not flash hint when switching from a tall scrolled item to a short item", async () => {
      const { result, rerender } = await renderHook(
        ({ resetKey }: { resetKey: string }) => useScrollOverflowHint({ enabled: true, resetKey }),
        { initialProps: { resetKey: "tall" } }
      );

      await act(() => {
        result.current.onLayout({
          nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 200 } },
        } as never);
        result.current.onContentSizeChange(320, 600);
      });
      expect(result.current.isHintVisible).toBe(true);

      // Scroll to bottom so hint hides
      await act(() => {
        result.current.onScroll({
          nativeEvent: {
            contentOffset: { x: 0, y: 400 },
            layoutMeasurement: { width: 320, height: 200 },
            contentSize: { width: 320, height: 600 },
          },
        } as never);
      });
      expect(result.current.isHintVisible).toBe(false);

      // Switch to a short item and report new height before the rAF flushes
      await rerender({ resetKey: "short" });
      expect(result.current.isHintVisible).toBe(false);

      await act(() => {
        result.current.onContentSizeChange(320, 150);
        jest.runOnlyPendingTimers();
      });
      expect(result.current.isHintVisible).toBe(false);
    });

    test("skips redundant React re-renders across repeated onScroll events when visibility is unchanged", async () => {
      let renderCount = 0;
      const { result } = await renderHook(() => {
        renderCount += 1;
        return useScrollOverflowHint({ enabled: true });
      });

      await act(() => {
        result.current.onLayout({
          nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 200 } },
        } as never);
        result.current.onContentSizeChange(320, 600);
      });
      expect(result.current.isHintVisible).toBe(true);
      const countAfterShow = renderCount;

      await act(() => {
        for (let y = 10; y <= 150; y += 10) {
          result.current.onScroll({
            nativeEvent: {
              contentOffset: { x: 0, y },
              layoutMeasurement: { width: 320, height: 200 },
              contentSize: { width: 320, height: 600 },
            },
          } as never);
        }
      });
      expect(renderCount).toBe(countAfterShow);
    });
  });

  describe("<ScrollOverflowHint />", () => {
    test("stays mounted as a pointer-transparent absolute overlay hidden from screen readers", async () => {
      const utils = await render(
        <ScrollOverflowHint visible={false} tone="canvas" bottomInset={12} testID="hint-overlay" />
      );

      const overlay = utils.getByTestId("hint-overlay", { includeHiddenElements: true });
      const flat = StyleSheet.flatten(overlay.props.style) as ViewStyle;
      expect(flat.position).toBe("absolute");
      expect(flat.left).toBe(0);
      expect(flat.right).toBe(0);
      expect(flat.bottom).toBe(0);
      expect(flat.opacity).toBe(0);
      expect(overlay.props.pointerEvents).toBe("none");
      expect(overlay.props.accessibilityElementsHidden).toBe(true);
      expect(overlay.props.importantForAccessibility).toBe("no-hide-descendants");

      await utils.rerender(
        <ScrollOverflowHint visible tone="elevated" bottomInset={12} testID="hint-overlay" />
      );
      await utils.rerender(
        <ScrollOverflowHint visible tone="elevated" bottomInset={12} testID="hint-overlay" />
      );
      const visibleFlat = StyleSheet.flatten(
        utils.getByTestId("hint-overlay", { includeHiddenElements: true }).props.style
      ) as ViewStyle;
      expect(visibleFlat.opacity).toBe(1);

      await utils.unmount();
      expect(cancelAnimation).toHaveBeenCalled();
    });

    test("skips withTiming when useReducedMotion returns true", async () => {
      jest.mocked(useReducedMotion).mockReturnValue(true);
      const utils = await render(<ScrollOverflowHint visible={false} testID="hint-reduced" />);
      jest.mocked(withTiming).mockClear();

      await utils.rerender(<ScrollOverflowHint visible testID="hint-reduced" />);
      expect(withTiming).not.toHaveBeenCalled();
      await utils.rerender(<ScrollOverflowHint visible testID="hint-reduced" />);
      const flat = StyleSheet.flatten(
        utils.getByTestId("hint-reduced", { includeHiddenElements: true }).props.style
      ) as ViewStyle;
      expect(flat.opacity).toBe(1);
    });
  });
});

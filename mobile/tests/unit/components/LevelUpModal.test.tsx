import React from "react";
import { Platform, StyleSheet } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import { LevelUpModal } from "../../../src/components/shell/LevelUpModal";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
} from "../../../src/core/utils/hapticsUtils";
import { playCue } from "../../../src/engine/feedbackSounds";
import { LEVEL_TIERS } from "../../../src/engine/levels";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { contrastRatio } from "../../helpers/contrast";
import { padSertoText } from "../../../src/theme/typography";

jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));

const mockInsets = { top: 44, bottom: 34, left: 0, right: 0 };
let mockReducedMotion = false;
const mockStatusBar = jest.fn((_props: { style?: string; animated?: boolean }) => null);

jest.mock("expo-status-bar", () => ({
  StatusBar: (props: { style?: string; animated?: boolean }) => mockStatusBar(props),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => mockInsets,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerNotificationHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));

jest.mock("react-native-reanimated", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const passthrough = (value: unknown) => value;
  return {
    __esModule: true,
    default: {
      View,
      createAnimatedComponent: (comp: unknown) => comp,
    },
    cancelAnimation: jest.fn(),
    Easing: { linear: passthrough },
    useAnimatedStyle: (factory: () => Record<string, unknown>) => factory(),
    useReducedMotion: () => mockReducedMotion,
    useDerivedValue: (factory: () => unknown) => ({ value: factory() }),
    useSharedValue: (initial: number) => ({ value: initial, set: jest.fn() }),
    withTiming: (value: unknown) => value,
  };
});

jest.mock("react-native-svg", () => {
  const ReactLib = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const SvgMock = ({ children, ...props }: { children?: React.ReactNode }) =>
    ReactLib.createElement(View, props, children);
  return {
    __esModule: true,
    default: SvgMock,
    Circle: SvgMock,
    Ellipse: SvgMock,
    G: SvgMock,
    Path: SvgMock,
    Polygon: SvgMock,
    Rect: SvgMock,
  };
});

describe("LevelUpModal", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    useAppStore.setState({
      themeMode: "light",
      pendingLevelUp: null,
      showLevelUpModal: false,
    });
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  test.each([
    ["android", 48, 0, { bottom: 0, height: 48 }],
    ["android", 0, 48, { right: 0, width: 48 }],
    ["android", 24, 0, null],
    ["ios", 34, 0, null],
  ] as const)(
    "%s with insets bottom=%s right=%s keeps dark system buttons readable",
    async (os, bottom, right, expected) => {
      const original = { os: Platform.OS, ...mockInsets };
      Object.defineProperty(Platform, "OS", { configurable: true, value: os });
      Object.assign(mockInsets, { bottom, right });
      try {
        useAppStore.setState({
          pendingLevelUp: { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 },
          showLevelUpModal: true,
        });
        const { queryByTestId } = await render(<LevelUpModal />);
        const strip = queryByTestId("level-up-navigation-bar");
        if (!expected) {
          expect(strip).toBeNull();
          return;
        }
        expect(StyleSheet.flatten(strip?.props.style)).toMatchObject({
          ...expected,
          backgroundColor: buildSuryoyeTheme("light").onSolid,
        });
      } finally {
        Object.defineProperty(Platform, "OS", { configurable: true, value: original.os });
        Object.assign(mockInsets, { bottom: original.bottom, right: original.right });
      }
    }
  );

  test("returns null when hidden or missing pendingLevelUp", async () => {
    const { queryByTestId } = await render(<LevelUpModal />);
    expect(queryByTestId("level-up-modal")).toBeNull();
    expect(mockStatusBar).not.toHaveBeenCalled();

    await act(async () => {
      useAppStore.setState({
        pendingLevelUp: { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 },
        showLevelUpModal: false,
      });
    });
    const second = await render(<LevelUpModal />);
    expect(second.queryByTestId("level-up-modal")).toBeNull();
  });

  test("renders opaque backdrop, translucent system bars, and light StatusBar in light mode", async () => {
    const tier = LEVEL_TIERS[0];
    const lightTheme = buildSuryoyeTheme("light");
    useAppStore.setState({
      themeMode: "light",
      pendingLevelUp: { fromLevel: 1, toLevel: 2, tier, totalXp: 100 },
      showLevelUpModal: true,
    });

    const { getByTestId, getByText } = await render(<LevelUpModal />);
    const modal = getByTestId("level-up-modal");
    const backdrop = getByTestId("level-up-backdrop");
    const backdropStyle = StyleSheet.flatten(backdrop.props.style);

    expect(modal.props.transparent).toBe(true);
    expect(modal.props.statusBarTranslucent).toBe(true);
    expect(modal.props.navigationBarTranslucent).toBe(true);
    expect(backdropStyle.backgroundColor).toBe(lightTheme.celebrationBackdrop);
    expect(backdropStyle.backgroundColor).not.toMatch(/^rgba\(/);
    expect(mockStatusBar).toHaveBeenCalledWith(
      expect.objectContaining({ style: "light", animated: true })
    );

    expect(getByText("Level 2")).toBeTruthy();
    expect(getByText(padSertoText(tier.titleSuraytSerto))).toBeTruthy();
    expect(getByText(tier.titleSuraytLat)).toBeTruthy();
    expect(getByText(tier.titleNl)).toBeTruthy();
  });

  test.each([false, true])("plays one level-up cue, reduced motion: %s", async (reduced) => {
    mockReducedMotion = reduced;
    try {
      useAppStore.setState({
        pendingLevelUp: { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 },
        showLevelUpModal: true,
      });
      const { rerender } = await render(<LevelUpModal />);
      await rerender(<LevelUpModal />);
      expect(jest.mocked(playCue).mock.calls).toEqual([["level-up"]]);
    } finally {
      mockReducedMotion = false;
    }
  });

  test("only the backdrop and the texts fade, so the button is there in the first frame", async () => {
    useAppStore.setState({
      pendingLevelUp: { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 },
      showLevelUpModal: true,
    });
    const { getByTestId, getByText } = await render(<LevelUpModal />);
    expect(getByTestId("level-up-modal").props.animationType).toBe("none");
    expect(getByTestId("level-up-emblem", { includeHiddenElements: true })).toBeTruthy();

    let animatedAncestors = 0;
    for (let node = getByText("Doorgaan").parent; node; node = node.parent) {
      if (StyleSheet.flatten(node.props.style)?.opacity === 0) animatedAncestors += 1;
      if (node.props.testID === "level-up-backdrop") break;
    }
    expect(animatedAncestors).toBe(1);
    await fireEvent.press(getByTestId("level-up-continue-btn"));
    expect(useAppStore.getState().showLevelUpModal).toBe(false);
  });

  test("triggers celebration haptics through hapticsUtils and clears timers on unmount", async () => {
    useAppStore.setState({
      themeMode: "dark",
      pendingLevelUp: { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 },
      showLevelUpModal: true,
    });

    const { unmount } = await render(<LevelUpModal />);
    expect(triggerNotificationHaptic).toHaveBeenCalledWith("success");
    expect(triggerImpactHaptic).not.toHaveBeenCalled();

    jest.advanceTimersByTime(259);
    expect(triggerImpactHaptic).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(triggerImpactHaptic).toHaveBeenLastCalledWith("medium");

    jest.advanceTimersByTime(279);
    expect(triggerImpactHaptic).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    expect(triggerImpactHaptic).toHaveBeenLastCalledWith("heavy");

    unmount();
  });

  test.each(
    (["light", "dark"] as const).flatMap((mode) =>
      LEVEL_TIERS.map((tier) => [mode, tier.titleNl, tier] as const)
    )
  )("keeps the continue label readable in %s mode on tier %s", async (mode, _title, tier) => {
    useAppStore.setState({
      themeMode: mode,
      pendingLevelUp: { fromLevel: 1, toLevel: 2, tier, totalXp: 100 },
      showLevelUpModal: true,
    });
    const { getByTestId, getByText } = await render(<LevelUpModal />);
    const surface = StyleSheet.flatten(
      getByTestId("level-up-continue-btn").props.style
    ).backgroundColor;
    const ink = StyleSheet.flatten(getByText("Doorgaan").props.style).color;

    expect(surface).toBe(tier.secondaryColor);
    expect(contrastRatio(String(ink), String(surface))).toBeGreaterThanOrEqual(4.5);
  });

  test("applies tier secondaryColor on SuryoyeButton and dismisses via button and back", async () => {
    const tier = LEVEL_TIERS[0];
    useAppStore.setState({
      themeMode: "light",
      pendingLevelUp: { fromLevel: 1, toLevel: 2, tier, totalXp: 100 },
      showLevelUpModal: true,
    });

    const { getByTestId } = await render(<LevelUpModal />);
    const continueBtn = getByTestId("level-up-continue-btn");
    const btnStyle = StyleSheet.flatten(continueBtn.props.style);

    expect(btnStyle.backgroundColor).toBe(tier.secondaryColor);
    expect(btnStyle.borderColor).toBe(tier.secondaryColor);

    await fireEvent.press(continueBtn);
    expect(useAppStore.getState().showLevelUpModal).toBe(false);
    expect(useAppStore.getState().pendingLevelUp).toBeNull();

    // Re-open and dismiss via Android back button
    await act(async () => {
      useAppStore.setState({
        pendingLevelUp: { fromLevel: 1, toLevel: 2, tier, totalXp: 100 },
        showLevelUpModal: true,
      });
    });
    const rerendered = await render(<LevelUpModal />);
    await act(async () => {
      rerendered.getByTestId("level-up-modal").props.onRequestClose();
    });
    expect(useAppStore.getState().showLevelUpModal).toBe(false);
    expect(useAppStore.getState().pendingLevelUp).toBeNull();
  });
});

import React from "react";
import { StyleSheet } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import { LevelUpModal } from "../../../src/components/suryoye-ui/LevelUpModal";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
} from "../../../src/core/utils/hapticsUtils";
import { LEVEL_TIERS } from "../../../src/engine/levels";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { padSertoText } from "../../../src/theme/typography";

const mockStatusBar = jest.fn((_props: { style?: string; animated?: boolean }) => null);

jest.mock("expo-status-bar", () => ({
  StatusBar: (props: { style?: string; animated?: boolean }) => mockStatusBar(props),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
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
    Easing: {
      linear: passthrough,
      quad: passthrough,
      out: (fn: unknown) => fn,
    },
    useAnimatedStyle: (factory: () => Record<string, unknown>) => factory(),
    useReducedMotion: () => false,
    useSharedValue: (initial: number) => ({ value: initial }),
    withDelay: (_delay: number, value: unknown) => value,
    withRepeat: (value: unknown) => value,
    withSequence: (...values: unknown[]) => values[values.length - 1],
    withSpring: (value: unknown) => value,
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

  test("triggers celebration haptics through hapticsUtils and clears timers on unmount", async () => {
    useAppStore.setState({
      themeMode: "dark",
      pendingLevelUp: { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 },
      showLevelUpModal: true,
    });

    const { unmount } = await render(<LevelUpModal />);
    expect(triggerNotificationHaptic).toHaveBeenCalledWith("success");
    expect(triggerImpactHaptic).not.toHaveBeenCalled();

    jest.advanceTimersByTime(180);
    expect(triggerImpactHaptic).toHaveBeenCalledWith("medium");

    jest.advanceTimersByTime(160);
    expect(triggerImpactHaptic).toHaveBeenCalledWith("heavy");

    unmount();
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

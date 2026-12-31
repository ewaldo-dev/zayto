import React from "react";
import { Dimensions, Keyboard, StyleSheet } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import { cancelAnimation, useReducedMotion, withTiming } from "react-native-reanimated";
import {
  AdaptiveTabBar,
  type ExpoTabsBarProps,
} from "../../../src/components/shell/AdaptiveTabBar";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import { useAppStore } from "../../../src/store/useAppStore";
import { SURYOYE_PALETTE } from "../../../src/theme/colors";
import {
  NAV_RAIL_WIDTH,
  NAV_SIDEBAR_WIDTH,
  type NavigationLayoutMode,
} from "../../../src/theme/layout";
import { padSertoText, SERTO_LINE_HEIGHT_SCALE, SURAYT_FONTS } from "../../../src/theme/typography";

jest.mock("react-native-svg", () => {
  const ReactMock = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const stub = (props: Record<string, unknown>) => ReactMock.createElement(View, props);
  return {
    __esModule: true,
    default: stub,
    Defs: stub,
    LinearGradient: stub,
    Rect: stub,
    Stop: stub,
  };
});

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

const mockEmit = jest.fn();
const mockNavigateToTab = jest.fn();

const ROUTE_DEFS = [
  { key: "index-key", name: "index", title: "Start", a11y: "Start" },
  { key: "learn-key", name: "learn", title: "Leerpad", a11y: "Leerpad" },
  { key: "review-key", name: "review", title: "Oefenen", a11y: "Oefenen" },
  { key: "dictionary-key", name: "dictionary", title: "Naslag", a11y: "Naslag en woordenboek" },
  { key: "stats-key", name: "stats", title: "Voortgang", a11y: "Voortgang" },
] as const;

function buildBarProps(activeIndex = 1): ExpoTabsBarProps {
  const routes = ROUTE_DEFS.map((r) => ({ key: r.key, name: r.name }));
  const descriptors = Object.fromEntries(
    ROUTE_DEFS.map((r) => [
      r.key,
      {
        options: {
          title: r.title,
          tabBarAccessibilityLabel: r.a11y,
          tabBarIcon: () => null,
        },
      },
    ])
  );

  return {
    state: {
      index: activeIndex,
      routes,
    },
    descriptors,
    emitter: { emit: mockEmit },
    navigateToTab: mockNavigateToTab,
    insets: { top: 24, right: 48, bottom: 20, left: 12 },
  } as unknown as ExpoTabsBarProps;
}

describe("AdaptiveTabBar", () => {
  const initialThemeMode = useAppStore.getState().themeMode;
  const initialWindow = Dimensions.get("window");

  beforeEach(() => {
    jest.clearAllMocks();
    mockEmit.mockReturnValue({ defaultPrevented: false });
    jest.mocked(useReducedMotion).mockReturnValue(false);
    useAppStore.setState({ themeMode: "light" });
    Dimensions.set({ window: { width: 390, height: 844, scale: 2, fontScale: 1 } });
  });

  afterEach(async () => {
    await act(async () => {
      Dimensions.set({ window: initialWindow });
      useAppStore.setState({ themeMode: initialThemeMode });
    });
  });

  it("renders bottom mode with 56x32 stadium pill (radius 16), top breathing room, and no square wrapper fill", async () => {
    const view = await render(<AdaptiveTabBar {...buildBarProps(1)} mode="bottom" />);
    const container = view.getByTestId("adaptive-nav-bottom");
    const containerStyle = StyleSheet.flatten(container.props.style);

    expect(containerStyle.height).toBe(86);
    expect(containerStyle.paddingTop).toBe(9);
    expect(containerStyle.backgroundColor).toBe(SURYOYE_PALETTE.light.surfaceElevated);
    expect(containerStyle.borderTopColor).toBe(SURYOYE_PALETTE.light.border);

    const activeTab = view.getByTestId("nav-tab-learn");
    const activeTabStyle = StyleSheet.flatten(activeTab.props.style);
    expect(activeTab.props.accessibilityRole).toBe("tab");
    expect(activeTab.props.accessibilityState).toEqual({ selected: true });
    expect(activeTabStyle.backgroundColor).toBeUndefined();
    expect(activeTabStyle.gap).toBe(4);
    expect(activeTabStyle.minHeight).toBe(48);

    const pillStyle = StyleSheet.flatten(view.getByTestId("nav-pill-learn").props.style);
    expect(pillStyle).toMatchObject({ width: 56, height: 32, borderRadius: 16 });

    const pillBgStyle = StyleSheet.flatten(view.getByTestId("nav-pill-bg-learn").props.style);
    expect(pillBgStyle).toMatchObject({
      borderRadius: 16,
      backgroundColor: SURYOYE_PALETTE.light.primarySoft,
      opacity: 1,
      transform: [{ scaleX: 1 }],
    });

    const inactivePillBgStyle = StyleSheet.flatten(
      view.getByTestId("nav-pill-bg-index").props.style
    );
    expect(inactivePillBgStyle).toMatchObject({
      opacity: 0,
      transform: [{ scaleX: 0.72 }],
    });

    const voortgangLabel = view.getByText("Voortgang");
    expect(voortgangLabel.props.maxFontSizeMultiplier).toBe(1.15);
    expect(voortgangLabel.props.numberOfLines).toBe(1);
  });

  it.each([
    [320, 1],
    [359, 1],
    [360, 1.15],
  ])("a bottom bar of %idp scales its labels up to %f", async (width, maxScale) => {
    Dimensions.set({ window: { width, height: 640, scale: 2, fontScale: 1.3 } });
    const view = await render(<AdaptiveTabBar {...buildBarProps(1)} mode="bottom" />);
    expect(view.getByText("Voortgang").props.maxFontSizeMultiplier).toBe(maxScale);
  });

  it("renders standard rail with 56x32 pill (radius 16) and compact landscape rail with 52x28 pill (radius 14)", async () => {
    Dimensions.set({ window: { width: 768, height: 1024, scale: 2, fontScale: 1 } });
    const standardView = await render(<AdaptiveTabBar {...buildBarProps(1)} mode="rail" />);
    const standardPill = StyleSheet.flatten(standardView.getByTestId("nav-pill-learn").props.style);
    const standardPillBg = StyleSheet.flatten(
      standardView.getByTestId("nav-pill-bg-learn").props.style
    );
    expect(standardPill).toMatchObject({ width: 56, height: 32, borderRadius: 16 });
    expect(standardPillBg.borderRadius).toBe(16);
    await standardView.unmount();

    Dimensions.set({ window: { width: 844, height: 390, scale: 2, fontScale: 1 } });
    const view = await render(<AdaptiveTabBar {...buildBarProps(1)} mode="rail" />);
    const rail = view.getByTestId("adaptive-nav-rail");
    const railStyle = StyleSheet.flatten(rail.props.style);

    expect(railStyle.width).toBe(NAV_RAIL_WIDTH + 12);
    expect(railStyle.paddingLeft).toBe(12);
    expect(railStyle.borderRightColor).toBe(SURYOYE_PALETTE.light.border);

    const railTab = view.getByTestId("nav-tab-stats");
    const railTabStyle = StyleSheet.flatten(railTab.props.style);
    expect(railTabStyle.minHeight).toBe(48);
    expect(railTabStyle.backgroundColor).toBeUndefined();

    const compactPill = StyleSheet.flatten(view.getByTestId("nav-pill-learn").props.style);
    const compactPillBg = StyleSheet.flatten(view.getByTestId("nav-pill-bg-learn").props.style);
    expect(compactPill).toMatchObject({ width: 52, height: 28, borderRadius: 14 });
    expect(compactPillBg.borderRadius).toBe(14);

    const voortgangLabel = view.getByText("Voortgang");
    expect(voortgangLabel.props.maxFontSizeMultiplier).toBe(1.15);
  });

  it("renders sidebar with full-row rounded active pill (radius 16), dark tokens, and ADR-004 Serto wordmark", async () => {
    useAppStore.setState({ themeMode: "dark" });

    const view = await render(<AdaptiveTabBar {...buildBarProps(1)} mode="sidebar" />);
    const sidebar = view.getByTestId("adaptive-nav-sidebar");
    const sidebarStyle = StyleSheet.flatten(sidebar.props.style);

    expect(sidebarStyle.width).toBe(NAV_SIDEBAR_WIDTH + 12);
    expect(sidebarStyle.paddingTop).toBe(24);
    expect(sidebarStyle.paddingBottom).toBe(20);
    expect(sidebarStyle.backgroundColor).toBe(SURYOYE_PALETTE.dark.surfaceElevated);

    const activeRow = view.getByTestId("nav-tab-learn");
    const activeRowStyle = StyleSheet.flatten(activeRow.props.style);
    expect(activeRow.props.accessibilityRole).toBe("tab");
    expect(activeRow.props.accessibilityState).toEqual({ selected: true });
    expect(activeRowStyle.backgroundColor).toBe(SURYOYE_PALETTE.dark.primarySoft);
    expect(activeRowStyle.minHeight).toBe(48);
    expect(activeRowStyle.borderRadius).toBe(16);

    const sertoText = view.getByText(padSertoText("ܙܰܝܬܳܐ"), { includeHiddenElements: true });
    const sertoStyle = StyleSheet.flatten(sertoText.props.style);
    expect(sertoStyle.fontFamily).toBe(SURAYT_FONTS.sertoRegular);
    expect(sertoStyle.fontSize).toBe(22);
    expect(sertoStyle.lineHeight).toBe(Math.round(22 * SERTO_LINE_HEIGHT_SCALE));
    expect(sertoStyle.paddingHorizontal).toBe(14);
    expect(sertoStyle.includeFontPadding).toBe(true);
    expect(sertoStyle.writingDirection).toBe("rtl");
  });

  it("respects useReducedMotion by skipping withTiming and cleans up animations on unmount", async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);

    const view = await render(<AdaptiveTabBar {...buildBarProps(0)} mode="bottom" />);
    expect(withTiming).not.toHaveBeenCalled();

    await view.rerender(<AdaptiveTabBar {...buildBarProps(2)} mode="bottom" />);
    expect(withTiming).not.toHaveBeenCalled();
    expect(view.getByTestId("nav-tab-review").props.accessibilityState).toEqual({ selected: true });

    const activeBg = StyleSheet.flatten(view.getByTestId("nav-pill-bg-review").props.style);
    expect(activeBg).toMatchObject({ opacity: 1, transform: [{ scaleX: 1 }] });

    await view.unmount();
    expect(cancelAnimation).toHaveBeenCalled();
  });

  it("animates only the pills whose focus changes", async () => {
    jest.mocked(useReducedMotion).mockReturnValue(false);

    const view = await render(<AdaptiveTabBar {...buildBarProps(0)} mode="bottom" />);
    expect(withTiming).not.toHaveBeenCalled();

    await view.rerender(<AdaptiveTabBar {...buildBarProps(2)} mode="bottom" />);
    const targets = jest.mocked(withTiming).mock.calls.map(([target]) => target);
    expect(targets).toEqual([0, 1]);

    await view.rerender(<AdaptiveTabBar {...buildBarProps(2)} mode="bottom" />);
    expect(withTiming).toHaveBeenCalledTimes(2);

    await view.unmount();
    expect(cancelAnimation).toHaveBeenCalled();
  });

  it.each<NavigationLayoutMode>(["bottom", "rail", "sidebar"])(
    "emits tabPress, triggers selection haptic, and navigates in %s mode",
    async (mode) => {
      const view = await render(<AdaptiveTabBar {...buildBarProps(0)} mode={mode} />);

      await fireEvent.press(view.getByTestId("nav-tab-review"));

      expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
      expect(mockEmit).toHaveBeenCalledWith({
        type: "tabPress",
        target: "review-key",
        canPreventDefault: true,
      });
      expect(mockNavigateToTab).toHaveBeenCalledWith("review-key");
    }
  );

  it.each<NavigationLayoutMode>(["rail", "sidebar"])(
    "keeps the first tap on a %s tab while the keyboard is open",
    async (mode) => {
      const view = await render(<AdaptiveTabBar {...buildBarProps(1)} mode={mode} />);
      expect(JSON.stringify(view.toJSON())).toContain('"keyboardShouldPersistTaps":"handled"');
    }
  );

  it("dismisses the keyboard before switching tabs", async () => {
    const dismissSpy = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});
    const view = await render(<AdaptiveTabBar {...buildBarProps(1)} mode="rail" />);
    await fireEvent.press(view.getByTestId("nav-tab-stats"));
    expect(dismissSpy).toHaveBeenCalledTimes(1);
    expect(dismissSpy.mock.invocationCallOrder[0]).toBeLessThan(
      mockNavigateToTab.mock.invocationCallOrder[0]
    );
    dismissSpy.mockRestore();
  });

  it("does not navigate when tabPress is defaultPrevented or tab is already active", async () => {
    const dismissSpy = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});
    mockEmit.mockReturnValueOnce({ defaultPrevented: true });
    const view = await render(<AdaptiveTabBar {...buildBarProps(1)} mode="rail" />);

    await fireEvent.press(view.getByTestId("nav-tab-stats"));
    expect(mockNavigateToTab).not.toHaveBeenCalled();

    await fireEvent.press(view.getByTestId("nav-tab-learn"));
    expect(mockNavigateToTab).not.toHaveBeenCalled();
    expect(dismissSpy).not.toHaveBeenCalled();
    dismissSpy.mockRestore();
  });

  it("lets sidebar labels wrap with large text", async () => {
    const view = await render(<AdaptiveTabBar {...buildBarProps(1)} mode="sidebar" />);
    const label = view.getByText("Leerpad");
    expect(label.props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(label.props.style).minWidth).toBe(0);
  });
});

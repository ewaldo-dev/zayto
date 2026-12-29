import React from "react";
import { Dimensions, StyleSheet } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import { AdaptiveTabBar, type ExpoTabsBarProps } from "../../../src/components/shell/AdaptiveTabBar";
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
    useAppStore.setState({ themeMode: "light" });
    Dimensions.set({ window: { width: 390, height: 844, scale: 2, fontScale: 1 } });
  });

  afterEach(async () => {
    await act(async () => {
      Dimensions.set({ window: initialWindow });
      useAppStore.setState({ themeMode: initialThemeMode });
    });
  });

  it("renders bottom mode with 5 Dutch tabs, M3 height, and capped font scaling", async () => {
    const view = await render(<AdaptiveTabBar {...buildBarProps(1)} mode="bottom" />);
    const container = view.getByTestId("adaptive-nav-bottom");
    const containerStyle = StyleSheet.flatten(container.props.style);

    expect(containerStyle.height).toBe(86);
    expect(containerStyle.backgroundColor).toBe(SURYOYE_PALETTE.light.surfaceElevated);
    expect(containerStyle.borderTopColor).toBe(SURYOYE_PALETTE.light.border);

    const activeTab = view.getByTestId("nav-tab-learn");
    expect(activeTab.props.accessibilityRole).toBe("tab");
    expect(activeTab.props.accessibilityState).toEqual({ selected: true });

    const voortgangLabel = view.getByText("Voortgang");
    expect(voortgangLabel.props.maxFontSizeMultiplier).toBe(1.15);
    expect(voortgangLabel.props.numberOfLines).toBe(1);
  });

  it("renders left navigation rail with 88dp + left inset width and compact landscape rhythm", async () => {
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

    const voortgangLabel = view.getByText("Voortgang");
    expect(voortgangLabel.props.maxFontSizeMultiplier).toBe(1.15);
  });

  it("renders sidebar with full-row active pill, dark mode tokens, and ADR-004 Serto wordmark", async () => {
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
    expect(activeRowStyle.backgroundColor).toBe(SURYOYE_PALETTE.dark.primarySoft);
    expect(activeRowStyle.minHeight).toBe(48);

    const sertoText = view.getByText(padSertoText("ܙܰܝܬܳܐ"), { includeHiddenElements: true });
    const sertoStyle = StyleSheet.flatten(sertoText.props.style);
    expect(sertoStyle.fontFamily).toBe(SURAYT_FONTS.sertoRegular);
    expect(sertoStyle.fontSize).toBe(22);
    expect(sertoStyle.lineHeight).toBe(Math.round(22 * SERTO_LINE_HEIGHT_SCALE));
    expect(sertoStyle.paddingHorizontal).toBe(14);
    expect(sertoStyle.includeFontPadding).toBe(true);
    expect(sertoStyle.writingDirection).toBe("rtl");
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

  it("does not navigate when tabPress is defaultPrevented or tab is already active", async () => {
    mockEmit.mockReturnValueOnce({ defaultPrevented: true });
    const view = await render(<AdaptiveTabBar {...buildBarProps(1)} mode="rail" />);

    await fireEvent.press(view.getByTestId("nav-tab-stats"));
    expect(mockNavigateToTab).not.toHaveBeenCalled();

    await fireEvent.press(view.getByTestId("nav-tab-learn"));
    expect(mockNavigateToTab).not.toHaveBeenCalled();
  });
});

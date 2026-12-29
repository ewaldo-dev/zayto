import React from "react";
import { Dimensions } from "react-native";
import { act, render } from "@testing-library/react-native";
import TabsLayout from "../../../src/app/(tabs)/_layout";
import { useAppStore } from "../../../src/store/useAppStore";
import { SURYOYE_PALETTE } from "../../../src/theme/colors";

const mockTabsProps = jest.fn();
const mockScreenProps = jest.fn();

jest.mock("expo-router", () => {
  const ReactMock = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");

  function MockTabsScreen(props: Record<string, unknown>) {
    mockScreenProps(props);
    return null;
  }

  function MockTabs(props: Record<string, unknown>) {
    mockTabsProps(props);
    return ReactMock.createElement(
      View,
      { testID: "tabs-mock" },
      props.children as React.ReactNode
    );
  }
  MockTabs.Screen = MockTabsScreen;

  return { Tabs: MockTabs };
});

jest.mock("../../../src/features/post-session/hooks/usePostSessionOfferGate", () => ({
  usePostSessionOfferGate: jest.fn(),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 24, right: 48, bottom: 20, left: 12 }),
}));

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

jest.mock("lucide-react-native", () => ({
  BarChart3: () => null,
  BookOpen: () => null,
  Compass: () => null,
  Home: () => null,
  Layers: () => null,
}));

interface CapturedTabsProps {
  tabBar?: (props: unknown) => React.ReactElement<{ mode?: string }>;
  screenOptions: {
    headerShown?: boolean;
    tabBarHideOnKeyboard?: boolean;
    tabBarPosition?: "bottom" | "left" | "right" | "top";
    sceneStyle?: {
      backgroundColor?: string;
      paddingLeft?: number;
      paddingRight?: number;
      paddingBottom?: number;
    };
  };
}

function getLatestTabsProps(): CapturedTabsProps {
  const calls = mockTabsProps.mock.calls;
  return calls[calls.length - 1][0] as CapturedTabsProps;
}

describe("TabsLayout (Adaptive Tabs)", () => {
  const initialThemeMode = useAppStore.getState().themeMode;
  const initialWindow = Dimensions.get("window");

  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ themeMode: "light" });
    Dimensions.set({ window: { width: 390, height: 844, scale: 2, fontScale: 1 } });
  });

  afterEach(async () => {
    await act(async () => {
      Dimensions.set({ window: initialWindow });
      useAppStore.setState({ themeMode: initialThemeMode });
    });
  });

  it("renders all 5 tabs with Dutch titles and accessibility labels", async () => {
    await render(<TabsLayout />);

    expect(mockScreenProps).toHaveBeenCalledTimes(5);
    const screens = mockScreenProps.mock.calls.map(([props]) => ({
      name: props.name,
      title: (props.options as { title?: string }).title,
      a11y: (props.options as { tabBarAccessibilityLabel?: string }).tabBarAccessibilityLabel,
    }));

    expect(screens).toEqual([
      { name: "index", title: "Start", a11y: "Start" },
      { name: "learn", title: "Leerpad", a11y: "Leerpad" },
      { name: "review", title: "Oefenen", a11y: "Oefenen" },
      { name: "dictionary", title: "Naslag", a11y: "Naslag en woordenboek" },
      { name: "stats", title: "Voortgang", a11y: "Voortgang" },
    ]);
  });

  it("uses bottom tabBarPosition without tabBarHideOnKeyboard on portrait phones", async () => {
    await render(<TabsLayout />);

    const { screenOptions, tabBar } = getLatestTabsProps();
    expect(screenOptions.headerShown).toBe(false);
    expect(screenOptions.tabBarHideOnKeyboard).toBeUndefined();
    expect(screenOptions.tabBarPosition).toBe("bottom");
    // The bottom bar owns the bottom inset; side insets belong to the scene.
    expect(screenOptions.sceneStyle).toEqual({
      backgroundColor: SURYOYE_PALETTE.light.background,
      paddingLeft: 12,
      paddingRight: 48,
    });
    expect(tabBar?.({}).props.mode).toBe("bottom");
  });

  it("switches to left navigation rail with safe-area sceneStyle on landscape phones", async () => {
    Dimensions.set({ window: { width: 844, height: 390, scale: 2, fontScale: 1 } });

    await render(<TabsLayout />);

    const { screenOptions, tabBar } = getLatestTabsProps();
    expect(screenOptions.tabBarPosition).toBe("left");
    expect(screenOptions.sceneStyle).toEqual({
      backgroundColor: SURYOYE_PALETTE.light.background,
      paddingRight: 48,
      paddingBottom: 20,
    });
    expect(tabBar?.({}).props.mode).toBe("rail");
  });

  it("switches to left sidebar with dark background sceneStyle on expanded tablets", async () => {
    useAppStore.setState({ themeMode: "dark" });
    Dimensions.set({ window: { width: 1280, height: 800, scale: 2, fontScale: 1 } });

    await render(<TabsLayout />);

    const { screenOptions, tabBar } = getLatestTabsProps();
    expect(screenOptions.tabBarPosition).toBe("left");
    expect(screenOptions.sceneStyle).toEqual({
      backgroundColor: SURYOYE_PALETTE.dark.background,
      paddingRight: 48,
      paddingBottom: 20,
    });
    expect(tabBar?.({}).props.mode).toBe("sidebar");
  });
});

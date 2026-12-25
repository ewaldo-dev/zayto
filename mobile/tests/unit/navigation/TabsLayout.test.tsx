import React from "react";
import { act, render } from "@testing-library/react-native";
import TabsLayout from "../../../src/app/(tabs)/_layout";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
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

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 20, left: 0 }),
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
  screenListeners?: { tabPress?: () => void };
  screenOptions: {
    headerShown?: boolean;
    tabBarHideOnKeyboard?: boolean;
    tabBarShowLabel?: boolean;
    tabBarActiveTintColor?: string;
    tabBarInactiveTintColor?: string;
    tabBarLabelStyle?: { fontFamily?: string; fontSize?: number };
    tabBarStyle?: {
      backgroundColor?: string;
      borderTopColor?: string;
      height?: number;
      paddingBottom?: number;
    };
  };
}

function getLatestTabsProps(): CapturedTabsProps {
  const calls = mockTabsProps.mock.calls;
  return calls[calls.length - 1][0] as CapturedTabsProps;
}

describe("TabsLayout (JS Tabs)", () => {
  const initialThemeMode = useAppStore.getState().themeMode;

  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ themeMode: "light" });
  });

  afterEach(async () => {
    await act(async () => {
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

  it("omits tabBarHideOnKeyboard and configures compact 66dp + bottomInset height with Light tokens", async () => {
    await render(<TabsLayout />);

    const { screenOptions } = getLatestTabsProps();
    const light = SURYOYE_PALETTE.light;

    expect(screenOptions.headerShown).toBe(false);
    expect(screenOptions.tabBarHideOnKeyboard).toBeUndefined();
    expect(screenOptions.tabBarShowLabel).toBe(true);
    expect(screenOptions.tabBarActiveTintColor).toBe(light.primaryText);
    expect(screenOptions.tabBarInactiveTintColor).toBe(light.textMuted);
    expect(screenOptions.tabBarLabelStyle).toMatchObject({
      fontFamily: "NotoSans-Bold",
      fontSize: 10,
    });
    expect(screenOptions.tabBarStyle).toMatchObject({
      backgroundColor: light.surfaceElevated,
      borderTopColor: light.border,
      height: 86,
      paddingBottom: 20,
    });
  });

  it("applies Dark Mode palette tokens when themeMode is dark", async () => {
    useAppStore.setState({ themeMode: "dark" });

    await render(<TabsLayout />);

    const { screenOptions } = getLatestTabsProps();
    const dark = SURYOYE_PALETTE.dark;

    expect(screenOptions.tabBarActiveTintColor).toBe(dark.primaryText);
    expect(screenOptions.tabBarInactiveTintColor).toBe(dark.textMuted);
    expect(screenOptions.tabBarStyle).toMatchObject({
      backgroundColor: dark.surfaceElevated,
      borderTopColor: dark.border,
    });
  });

  it("fires selection haptic on tabPress", async () => {
    await render(<TabsLayout />);

    const { screenListeners } = getLatestTabsProps();
    screenListeners?.tabPress?.();

    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
  });
});

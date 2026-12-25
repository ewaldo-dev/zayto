import React from "react";
import { render } from "@testing-library/react-native";
import TabsLayout from "../../../src/app/(tabs)/_layout";

const mockTabsProps = jest.fn();

jest.mock("expo-router", () => {
  const ReactMock = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");

  function MockTabs(props: Record<string, unknown>) {
    mockTabsProps(props);
    return ReactMock.createElement(View, { testID: "tabs-mock" });
  }
  function MockTabsScreen() {
    return null;
  }
  MockTabs.Screen = MockTabsScreen;
  return { Tabs: MockTabs };
});

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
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

describe("TabsLayout", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("hides the bottom tab bar when the keyboard opens without overriding display", async () => {
    await render(<TabsLayout />);

    expect(mockTabsProps).toHaveBeenCalledTimes(1);
    const { screenOptions } = mockTabsProps.mock.calls[0][0] as {
      screenOptions: {
        tabBarHideOnKeyboard?: boolean;
        tabBarStyle?: Record<string, unknown>;
      };
    };

    expect(screenOptions.tabBarHideOnKeyboard).toBe(true);
    expect(screenOptions.tabBarStyle?.display).toBeUndefined();
  });
});

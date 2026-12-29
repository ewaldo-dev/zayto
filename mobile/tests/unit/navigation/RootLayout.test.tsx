import React from "react";
import { render } from "@testing-library/react-native";
import RootLayout from "../../../src/app/_layout";
import { SURYOYE_PALETTE } from "../../../src/theme/colors";

type LayoutOptions = { contentStyle?: Record<string, unknown>; gestureEnabled?: boolean };
const mockStackProps = jest.fn<void, [{ screenOptions: LayoutOptions }]>();
const mockScreenProps = jest.fn<void, [{ name: string; options: LayoutOptions }]>();

jest.mock("expo-router", () => {
  function MockStack(props: { screenOptions: LayoutOptions; children: React.ReactNode }) {
    mockStackProps(props);
    return props.children;
  }
  MockStack.Screen = function MockScreen(props: { name: string; options: LayoutOptions }) {
    mockScreenProps(props);
    return null;
  };
  return { Stack: MockStack };
});
jest.mock("expo-status-bar", () => ({ StatusBar: () => null }));
jest.mock("expo-font", () => ({ useFonts: () => [true] }));
jest.mock("react-native-gesture-handler", () => ({
  GestureHandlerRootView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 48, bottom: 20, left: 32 }),
}));
jest.mock("../../../src/hooks/useRootAppBootstrap", () => ({
  useRootAppBootstrap: () => ({ dbReady: true, dbError: null, retryInit: jest.fn() }),
}));
jest.mock("../../../src/components/shell/AudioErrorBanner", () => ({
  AudioErrorBanner: () => null,
}));
jest.mock("../../../src/components/shell/LevelUpModal", () => ({ LevelUpModal: () => null }));
jest.mock("../../../src/components/shell/XpGainToast", () => ({ XpGainToast: () => null }));
jest.mock("../../../src/components/errors/AppErrorView", () => ({ AppErrorView: () => null }));
jest.mock("../../../src/components/errors/RootErrorBoundary", () => ({
  RootErrorBoundary: () => null,
  RootErrorCatcher: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("../../../src/features/feedback/components/FeedbackHost", () => ({
  FeedbackHost: ({ children }: { children: React.ReactNode }) => children,
}));

describe("RootLayout safe areas", () => {
  it("applies side insets to stack screens but leaves tabs to their own layout", async () => {
    await render(<RootLayout />);

    const background = SURYOYE_PALETTE.light.background;
    expect(mockStackProps.mock.lastCall?.[0].screenOptions.contentStyle).toEqual({
      backgroundColor: background,
      paddingLeft: 32,
      paddingRight: 48,
    });
    const tabs = mockScreenProps.mock.calls.find(([props]) => props.name === "(tabs)");
    expect(tabs?.[0].options.contentStyle).toEqual({ backgroundColor: background });
  });

  it("turns off swipe-back on the save step, so leaving always continues the lesson", async () => {
    await render(<RootLayout />);
    const save = mockScreenProps.mock.calls.find(([props]) => props.name === "save-progress");
    expect(save?.[0].options.gestureEnabled).toBe(false);
  });
});

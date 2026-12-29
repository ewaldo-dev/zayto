import React from "react";
import { Dimensions, StyleSheet } from "react-native";
import { act, render } from "@testing-library/react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import { computeKeyboardSpacerHeight, KeyboardScrollSpacer } from "@suryoye-ui";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 20, left: 0 }),
}));

const mockUseReanimatedKeyboardAnimation = useReanimatedKeyboardAnimation as jest.Mock;

describe("computeKeyboardSpacerHeight", () => {
  it("returns 0 when keyboard is closed", () => {
    expect(computeKeyboardSpacerHeight(0, 86)).toBe(0);
    expect(computeKeyboardSpacerHeight(0, 0)).toBe(0);
  });

  it("subtracts bottomOffset from negative or positive keyboard heights", () => {
    expect(computeKeyboardSpacerHeight(-320, 86)).toBe(234);
    expect(computeKeyboardSpacerHeight(320, 20)).toBe(300);
  });

  it("clamps to 0 when bottomOffset exceeds keyboard height", () => {
    expect(computeKeyboardSpacerHeight(-60, 86)).toBe(0);
  });
});

describe("KeyboardScrollSpacer", () => {
  const initialWindow = Dimensions.get("window");

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseReanimatedKeyboardAnimation.mockReturnValue({
      height: { value: 0 },
      progress: { value: 0 },
    });
    Dimensions.set({ window: { width: 390, height: 844, scale: 2, fontScale: 1 } });
  });

  afterEach(async () => {
    await act(async () => {
      Dimensions.set({ window: initialWindow });
    });
  });

  it("renders 0 height when keyboard is closed", async () => {
    const view = await render(<KeyboardScrollSpacer testID="kb-spacer" />);
    const style = StyleSheet.flatten(view.getByTestId("kb-spacer").props.style);
    expect(style.height).toBe(0);
  });

  it("subtracts only bottom safe-area inset when not inside tab bar", async () => {
    mockUseReanimatedKeyboardAnimation.mockReturnValue({
      height: { value: -300 },
      progress: { value: 1 },
    });

    const view = await render(<KeyboardScrollSpacer testID="kb-spacer" />);
    const style = StyleSheet.flatten(view.getByTestId("kb-spacer").props.style);
    // 300 - 20 (insets.bottom) = 280
    expect(style.height).toBe(280);
  });

  it("subtracts full tab bar height (66 + bottomInset) when insideTabBar is true on portrait", async () => {
    mockUseReanimatedKeyboardAnimation.mockReturnValue({
      height: { value: -300 },
      progress: { value: 1 },
    });

    const view = await render(<KeyboardScrollSpacer testID="kb-spacer" insideTabBar />);
    const style = StyleSheet.flatten(view.getByTestId("kb-spacer").props.style);
    // 300 - (66 + 20) = 214
    expect(style.height).toBe(214);
  });

  it("subtracts only bottom safe-area inset when insideTabBar is true in side-nav mode", async () => {
    Dimensions.set({ window: { width: 1024, height: 768, scale: 2, fontScale: 1 } });
    mockUseReanimatedKeyboardAnimation.mockReturnValue({
      height: { value: -300 },
      progress: { value: 1 },
    });

    const view = await render(<KeyboardScrollSpacer testID="kb-spacer" insideTabBar />);
    const style = StyleSheet.flatten(view.getByTestId("kb-spacer").props.style);
    // 300 - 20 (insets.bottom only; side navigation is on the left) = 280
    expect(style.height).toBe(280);
  });
});

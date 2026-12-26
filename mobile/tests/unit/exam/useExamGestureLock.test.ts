import { Platform } from "react-native";
import { renderHook } from "@testing-library/react-native";
import { useExamGestureLock } from "../../../src/features/exam/hooks/useExamGestureLock";

const mockSetOptions = jest.fn();

jest.mock("expo-router", () => ({
  useNavigation: () => ({
    setOptions: (...args: unknown[]) => mockSetOptions(...args),
  }),
}));

describe("useExamGestureLock", () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(Platform, "OS", { value: "ios", configurable: true });
  });

  afterAll(() => {
    Object.defineProperty(Platform, "OS", { value: originalOs, configurable: true });
  });

  it("disables iOS swipe-back while locked and re-enables when unlocked or unmounted", async () => {
    const { rerender, unmount } = await renderHook(
      ({ locked }: { locked: boolean }) => useExamGestureLock(locked),
      { initialProps: { locked: true } }
    );

    expect(mockSetOptions).toHaveBeenCalledWith({ gestureEnabled: false });

    mockSetOptions.mockClear();
    await rerender({ locked: false });
    expect(mockSetOptions).toHaveBeenLastCalledWith({ gestureEnabled: true });

    mockSetOptions.mockClear();
    await unmount();
    expect(mockSetOptions).toHaveBeenCalledWith({ gestureEnabled: true });
  });

  it("is a no-op on Android", async () => {
    Object.defineProperty(Platform, "OS", { value: "android", configurable: true });

    await renderHook(() => useExamGestureLock(true));
    expect(mockSetOptions).not.toHaveBeenCalled();
  });
});

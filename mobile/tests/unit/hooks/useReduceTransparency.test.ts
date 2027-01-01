import { act, renderHook } from "@testing-library/react-native";
import { AccessibilityInfo, Platform } from "react-native";
import { useReduceTransparency } from "../../../src/hooks/useReduceTransparency";

describe("useReduceTransparency", () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(Platform, "OS", { value: "ios", writable: true, configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(Platform, "OS", {
      value: originalOs,
      writable: true,
      configurable: true,
    });
    jest.restoreAllMocks();
  });

  test("shares one AccessibilityInfo listener across mounted consumers and cleans up at 0 subscribers", async () => {
    let onChanged: ((value: boolean) => void) | null = null;
    const remove = jest.fn();
    const readSpy = jest
      .spyOn(AccessibilityInfo, "isReduceTransparencyEnabled")
      .mockResolvedValue(false);
    const listenSpy = jest
      .spyOn(AccessibilityInfo, "addEventListener")
      .mockImplementation((_event, handler) => {
        onChanged = handler as (value: boolean) => void;
        return { remove } as never;
      });

    const first = await renderHook(() => useReduceTransparency());
    const second = await renderHook(() => useReduceTransparency());

    expect(readSpy).toHaveBeenCalledTimes(1);
    expect(listenSpy).toHaveBeenCalledTimes(1);
    expect(first.result.current).toBe(false);
    expect(second.result.current).toBe(false);

    await act(async () => {
      onChanged?.(true);
    });
    expect(first.result.current).toBe(true);
    expect(second.result.current).toBe(true);

    await first.unmount();
    expect(remove).not.toHaveBeenCalled();

    await second.unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  test("does not subscribe on Android", async () => {
    Object.defineProperty(Platform, "OS", { value: "android", writable: true, configurable: true });
    const listenSpy = jest.spyOn(AccessibilityInfo, "addEventListener");

    const hook = await renderHook(() => useReduceTransparency());
    expect(hook.result.current).toBe(false);
    expect(listenSpy).not.toHaveBeenCalled();
    await hook.unmount();
  });
});

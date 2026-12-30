import { act, renderHook } from "@testing-library/react-native";
import { AppState, AppStateStatus } from "react-native";
import { useRefreshOnReturn } from "../../../src/hooks/useRefreshOnReturn";

let mockIsFocused = true;
jest.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    const isFocused = mockIsFocused;
    useEffect(() => (isFocused ? effect() : undefined), [effect, isFocused]);
  },
}));

describe("useRefreshOnReturn", () => {
  const refresh = jest.fn();
  const listeners = new Set<(state: AppStateStatus) => void>();
  const notify = (...states: AppStateStatus[]) =>
    act(async () => states.forEach((state) => listeners.forEach((listener) => listener(state))));

  async function renderScreen() {
    const { rerender, unmount } = await renderHook(() => useRefreshOnReturn(refresh));
    const setFocused = async (isFocused: boolean) => {
      mockIsFocused = isFocused;
      await rerender(undefined);
    };
    return { setFocused, unmount };
  }

  beforeEach(() => {
    mockIsFocused = true;
    listeners.clear();
    refresh.mockClear();
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
      listeners.add(handler as (state: AppStateStatus) => void);
      return { remove: () => listeners.delete(handler as (state: AppStateStatus) => void) };
    });
  });
  afterEach(() => jest.restoreAllMocks());

  test("skips the first focus and refreshes on every later one", async () => {
    const { setFocused } = await renderScreen();
    expect(refresh).not.toHaveBeenCalled();
    await setFocused(false);
    await setFocused(true);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test("refreshes when the app returns from the background, not after inactive alone", async () => {
    await renderScreen();
    await notify("inactive", "active");
    expect(refresh).not.toHaveBeenCalled();
    await notify("inactive", "background", "inactive", "active");
    expect(refresh).toHaveBeenCalledTimes(1);
    await notify("inactive", "active");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test("ignores the app state while another screen is in front and after unmount", async () => {
    const { setFocused, unmount } = await renderScreen();
    await setFocused(false);
    await notify("background", "active");
    expect(refresh).not.toHaveBeenCalled();
    await setFocused(true);
    await unmount();
    expect(listeners.size).toBe(0);
  });
});

import { Alert, BackHandler, Platform, Pressable, Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import {
  useSessionExitGuard,
  UseSessionExitGuardOptions,
} from "../../../src/hooks/useSessionExitGuard";

const mockSetOptions = jest.fn();
const mockCanGoBack = jest.fn(() => true);
let mockIsFocused = true;

jest.mock("expo-router", () => ({
  useRouter: () => ({ canGoBack: mockCanGoBack }),
  useNavigation: () => ({
    setOptions: mockSetOptions,
  }),
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    useEffect(() => {
      if (!mockIsFocused) return undefined;
      const cleanup = effect();
      return () => {
        if (typeof cleanup === "function") cleanup();
      };
    }, [effect]);
  },
}));

function GuardHarness(props: UseSessionExitGuardOptions) {
  const { requestExit } = useSessionExitGuard(props);
  return (
    <Pressable onPress={requestExit} accessibilityRole="button">
      <Text>Exit</Text>
    </Pressable>
  );
}

describe("useSessionExitGuard", () => {
  const originalPlatformOs = Platform.OS;
  let alertSpy: jest.SpyInstance;
  let backAddSpy: jest.SpyInstance;
  let backListener: (() => boolean) | null = null;
  let mockBackRemove: jest.Mock;

  beforeEach(() => {
    mockSetOptions.mockReset();
    mockCanGoBack.mockReturnValue(true);
    mockIsFocused = true;
    backListener = null;
    mockBackRemove = jest.fn();
    Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    backAddSpy = jest
      .spyOn(BackHandler, "addEventListener")
      .mockImplementation((_eventName, handler) => {
        backListener = handler as () => boolean;
        return { remove: mockBackRemove };
      });
  });

  afterEach(() => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: originalPlatformOs });
    alertSpy.mockRestore();
    backAddSpy.mockRestore();
  });

  test("exits immediately without alert when enabled is false", async () => {
    const onConfirmExit = jest.fn();
    const { getByText } = await render(
      <GuardHarness
        enabled={false}
        title="Les stoppen?"
        message="Je voortgang..."
        onConfirmExit={onConfirmExit}
      />
    );

    await fireEvent.press(getByText("Exit"));

    expect(alertSpy).not.toHaveBeenCalled();
    expect(onConfirmExit).toHaveBeenCalledTimes(1);
  });

  test.each([
    [true, false, 0],
    [false, true, 1],
  ])(
    "without progress and a previous screen %s: Android back is handled %s",
    async (canGoBack, isHandled, exits) => {
      mockCanGoBack.mockReturnValue(canGoBack);
      const onConfirmExit = jest.fn();
      await render(
        <GuardHarness enabled={false} title="T" message="M" onConfirmExit={onConfirmExit} />
      );
      expect(backListener?.()).toBe(isHandled);
      expect(onConfirmExit).toHaveBeenCalledTimes(exits);
      expect(alertSpy).not.toHaveBeenCalled();
    }
  );

  test.each([true, false])("does not listen while unfocused (enabled: %s)", async (enabled) => {
    mockIsFocused = false;
    await render(
      <GuardHarness enabled={enabled} title="T" message="M" onConfirmExit={jest.fn()} />
    );
    expect(backAddSpy).not.toHaveBeenCalled();
  });

  test("shows Doorgaan / Stoppen confirmation when enabled and respects both choices", async () => {
    const onConfirmExit = jest.fn();
    const { getByText } = await render(
      <GuardHarness
        enabled
        title="Les stoppen?"
        message="Je beantwoorde vragen blijven bewaard."
        onConfirmExit={onConfirmExit}
      />
    );

    await fireEvent.press(getByText("Exit"));
    expect(alertSpy).toHaveBeenCalledTimes(1);
    const [title, message, buttons] = alertSpy.mock.calls[0];
    expect(title).toBe("Les stoppen?");
    expect(message).toBe("Je beantwoorde vragen blijven bewaard.");
    expect(buttons.map((b: { text: string }) => b.text)).toEqual(["Doorgaan", "Stoppen"]);

    // Second tap while alert is open does not stack another alert
    await fireEvent.press(getByText("Exit"));
    expect(alertSpy).toHaveBeenCalledTimes(1);

    // Pressing Doorgaan dismisses without exiting and releases the guard
    buttons[0].onPress();
    expect(onConfirmExit).not.toHaveBeenCalled();

    // Pressing Exit again now opens a fresh alert, and Stoppen exits
    await fireEvent.press(getByText("Exit"));
    expect(alertSpy).toHaveBeenCalledTimes(2);
    alertSpy.mock.calls[1][2][1].onPress();
    expect(onConfirmExit).toHaveBeenCalledTimes(1);
  });

  test("intercepts Android hardwareBackPress only while focused and enabled, and cleans up on unmount", async () => {
    const onConfirmExit = jest.fn();
    const { unmount } = await render(
      <GuardHarness enabled title="Les stoppen?" message="Bericht" onConfirmExit={onConfirmExit} />
    );

    expect(backAddSpy).toHaveBeenCalledWith("hardwareBackPress", expect.any(Function));
    expect(backListener).not.toBeNull();

    const handled = backListener?.();
    expect(handled).toBe(true);
    expect(alertSpy).toHaveBeenCalledTimes(1);

    await unmount();
    expect(mockBackRemove).toHaveBeenCalledTimes(1);
  });

  test("disables iOS swipe-back gesture while enabled and restores it on cleanup", async () => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: "ios" });
    const { unmount } = await render(
      <GuardHarness enabled title="Les stoppen?" message="Bericht" onConfirmExit={jest.fn()} />
    );

    expect(mockSetOptions).toHaveBeenCalledWith({ gestureEnabled: false });
    expect(backAddSpy).not.toHaveBeenCalled();

    await unmount();
    expect(mockSetOptions).toHaveBeenLastCalledWith({ gestureEnabled: true });
  });

  test("does not touch iOS gestureEnabled when enabled stays false", async () => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: "ios" });
    const { unmount } = await render(
      <GuardHarness
        enabled={false}
        title="Les stoppen?"
        message="Bericht"
        onConfirmExit={jest.fn()}
      />
    );

    expect(mockSetOptions).not.toHaveBeenCalled();

    await unmount();
    expect(mockSetOptions).not.toHaveBeenCalled();
  });
});

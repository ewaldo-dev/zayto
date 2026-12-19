import { act, renderHook } from "@testing-library/react-native";
import { AppState, Linking, Platform } from "react-native";
import { useMicPermission } from "../../../src/features/quiz/hooks/useMicPermission";

type Perm = { granted: boolean; canAskAgain: boolean };

const mockGetPermissions = jest.fn<Promise<Perm>, []>();
const mockRequestPermissions = jest.fn<Promise<Perm>, []>();

jest.mock("expo-audio", () => ({
  getRecordingPermissionsAsync: () => mockGetPermissions(),
  requestRecordingPermissionsAsync: () => mockRequestPermissions(),
}));

describe("useMicPermission", () => {
  const originalPlatformOs = Platform.OS;

  beforeEach(() => {
    (Platform as { OS: string }).OS = "android";
    jest.clearAllMocks();
    mockGetPermissions.mockResolvedValue({ granted: false, canAskAgain: true });
    mockRequestPermissions.mockResolvedValue({ granted: true, canAskAgain: true });
  });

  afterEach(() => {
    (Platform as { OS: string }).OS = originalPlatformOs;
    jest.restoreAllMocks();
  });

  test.each([
    [{ granted: true, canAskAgain: true }, "granted", true],
    [{ granted: false, canAskAgain: false }, "denied", false],
    [{ granted: false, canAskAgain: true }, "unknown", true],
  ])("maps the initial permission %j to %s", async (perm, state, canAskAgain) => {
    mockGetPermissions.mockResolvedValue(perm);
    const { result } = await renderHook(() => useMicPermission());
    await act(async () => {});
    expect(result.current.state).toBe(state);
    expect(result.current.canAskAgain).toBe(canAskAgain);
  });

  test("keeps unknown state when the initial check throws", async () => {
    mockGetPermissions.mockRejectedValue(new Error("unavailable"));
    const { result } = await renderHook(() => useMicPermission());
    await act(async () => {});
    expect(result.current.state).toBe("unknown");
  });

  test("does nothing when disabled", async () => {
    const { result } = await renderHook(() => useMicPermission({ enabled: false }));
    await act(async () => {
      expect(await result.current.request()).toEqual({
        granted: false,
        canAskAgain: false,
        failed: false,
      });
    });
    expect(mockGetPermissions).not.toHaveBeenCalled();
    expect(mockRequestPermissions).not.toHaveBeenCalled();
  });

  test("request reports permanent denial", async () => {
    mockRequestPermissions.mockResolvedValue({ granted: false, canAskAgain: false });
    const { result } = await renderHook(() => useMicPermission());
    await act(async () => {
      await result.current.request();
    });
    expect(result.current.state).toBe("denied");
    expect(result.current.canAskAgain).toBe(false);
  });

  test("request failure re-reads permissions to learn canAskAgain", async () => {
    mockRequestPermissions.mockRejectedValue(new Error("boom"));
    mockGetPermissions.mockResolvedValue({ granted: false, canAskAgain: false });
    const { result } = await renderHook(() => useMicPermission());
    await act(async () => {});
    let outcome: Awaited<ReturnType<typeof result.current.request>> | undefined;
    await act(async () => {
      outcome = await result.current.request();
    });
    expect(outcome).toEqual({ granted: false, canAskAgain: false, failed: true });
    expect(result.current.state).toBe("denied");
    expect(result.current.canAskAgain).toBe(false);
  });

  test("re-checks when the app becomes active again while denied", async () => {
    let listener: (state: string) => void = () => {};
    const remove = jest.fn();
    jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, cb: never) => {
      listener = cb;
      return { remove };
    }) as never);
    mockGetPermissions.mockResolvedValue({ granted: false, canAskAgain: false });

    const { result } = await renderHook(() => useMicPermission());
    await act(async () => {});
    expect(result.current.state).toBe("denied");

    mockGetPermissions.mockResolvedValue({ granted: true, canAskAgain: true });
    await act(async () => {
      listener("active");
    });
    expect(result.current.state).toBe("granted");
    expect(remove).toHaveBeenCalled();
  });

  test("does not subscribe to AppState unless denied", async () => {
    const spy = jest.spyOn(AppState, "addEventListener");
    await renderHook(() => useMicPermission());
    await act(async () => {});
    expect(spy).not.toHaveBeenCalled();
  });

  test("openSettings opens device settings on native and is a no-op on web", async () => {
    const openSpy = jest.spyOn(Linking, "openSettings").mockResolvedValue();
    const { result } = await renderHook(() => useMicPermission());
    result.current.openSettings();
    expect(openSpy).toHaveBeenCalledTimes(1);

    (Platform as { OS: string }).OS = "web";
    const web = await renderHook(() => useMicPermission());
    web.result.current.openSettings();
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(web.result.current.state).toBe("denied");
    expect(web.result.current.canAskAgain).toBe(false);
    expect(mockGetPermissions).toHaveBeenCalledTimes(1);
  });
});

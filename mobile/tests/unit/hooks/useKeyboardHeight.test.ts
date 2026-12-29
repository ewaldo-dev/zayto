import { act, renderHook } from "@testing-library/react-native";
import { Dimensions, Keyboard, Platform } from "react-native";
import {
  computeKeyboardLift,
  resolveTrustedWindowBottom,
  updateModalBaseline,
  useKeyboardHeight,
} from "../../../src/hooks/useKeyboardHeight";

jest.mock("react-native-reanimated", () => ({
  Easing: { out: () => () => 0, cubic: () => 0 },
  useAnimatedStyle: (fn: () => Record<string, unknown>) => fn(),
  useSharedValue: (initial: number) => {
    const sv = {
      value: initial,
      get: () => sv.value,
      set: (next: number) => {
        sv.value = next;
      },
    };
    return sv;
  },
  withTiming: (v: number) => v,
}));

describe("computeKeyboardLift", () => {
  it("returns 0 on Android until the container has been measured", () => {
    expect(computeKeyboardLift("android", 320)).toBe(0);
    expect(computeKeyboardLift("android", 320, null, 792)).toBe(0);
    expect(computeKeyboardLift("android", 320, 792, null)).toBe(0);
  });

  it("lifts Android edge-to-edge containers that still extend under the IME", () => {
    expect(computeKeyboardLift("android", 320, 792, 792)).toBe(320);
  });

  it("returns 0 when adjustResize already shrank the container above the keyboard", () => {
    expect(computeKeyboardLift("android", 320, 472, 792)).toBe(0);
  });

  it("returns the real overlap for a partially resized container", () => {
    expect(computeKeyboardLift("android", 320, 600, 792)).toBe(128);
  });

  it("mounts correctly with an already open keyboard because it needs no baseline", () => {
    // Container measured while the keyboard is open and no resize happened
    expect(computeKeyboardLift("android", 300, 792, 792)).toBe(300);
    // Container measured while the keyboard is open and adjustResize shrank it
    expect(computeKeyboardLift("android", 300, 492, 792)).toBe(0);
  });

  it("handles split-screen windows that are smaller than the screen", () => {
    // Portrait split-screen: app window is 600dp tall, keyboard covers its bottom 300dp
    expect(computeKeyboardLift("android", 300, 600, 600)).toBe(300);
    // Same split-screen window after adjustResize shrank it to the keyboard top
    expect(computeKeyboardLift("android", 300, 300, 600)).toBe(0);
  });

  it("measures against the modal root instead of the keyboard height when provided", () => {
    // Inside a modal window whose root bottom sits 40dp above the window bottom
    expect(computeKeyboardLift("android", 300, 752, 752)).toBe(300);
    expect(computeKeyboardLift("android", 300, 452, 752)).toBe(0);
  });

  it("never lifts more than the keyboard height", () => {
    expect(computeKeyboardLift("android", 320, 900, 792)).toBe(320);
    expect(computeKeyboardLift("android", 320, 100, 792)).toBe(0);
  });

  it("returns full keyboard height on iOS", () => {
    expect(computeKeyboardLift("ios", 336)).toBe(336);
    expect(computeKeyboardLift("ios", 336, 844, 844)).toBe(336);
  });

  it("returns 0 when keyboard is hidden", () => {
    expect(computeKeyboardLift("android", 0, 792, 792)).toBe(0);
    expect(computeKeyboardLift("ios", 0)).toBe(0);
  });
});

describe("updateModalBaseline & adjustResize race", () => {
  it("keeps the pre-keyboard baseline when adjustResize fires onLayout before keyboardDidShow", () => {
    // 1. Modal opens with keyboard closed (412x840)
    let baseline = updateModalBaseline(null, 412, 840, false);
    expect(baseline).toEqual({ width: 412, bottom: 840 });

    // 2. Android adjustResize shrinks modal to 540dp BEFORE keyboardDidShow (kbOpen still false)
    baseline = updateModalBaseline(baseline, 412, 540, false);
    expect(baseline).toEqual({ width: 412, bottom: 840 });

    // 3. keyboardDidShow arrives with 300dp keyboard -> lift is 0 (no double lift)
    expect(computeKeyboardLift("android", 300, 540, baseline!.bottom)).toBe(0);
  });

  it("lifts full keyboard height when modal stays full-screen under edge-to-edge overlay", () => {
    const baseline = updateModalBaseline(null, 412, 840, false);
    expect(computeKeyboardLift("android", 300, 840, baseline!.bottom)).toBe(300);
  });

  it("keeps the old baseline while no trusted window height is known, then resets when closed", () => {
    const portrait = updateModalBaseline(null, 412, 840, false);
    const duringKb = updateModalBaseline(portrait, 840, 212, true);
    expect(duringKb).toEqual(portrait);

    const afterKb = updateModalBaseline(duringKb, 840, 412, false);
    expect(afterKb).toEqual({ width: 840, bottom: 412 });
  });

  it.each([
    ["portrait to landscape, overlay", 412, 840, 840, 412, 412, 250],
    ["portrait to landscape, adjustResize", 412, 840, 840, 162, 412, 0],
    ["landscape to portrait, overlay", 840, 412, 412, 840, 840, 250],
    ["landscape to portrait, adjustResize", 840, 412, 412, 590, 840, 0],
  ])(
    "re-anchors to the new window when rotating with an open keyboard: %s",
    (_label, oldWidth, oldBottom, newWidth, newBottom, windowBottom, expectedLift) => {
      const before = updateModalBaseline(null, oldWidth, oldBottom, false);
      const after = updateModalBaseline(before, newWidth, newBottom, true, windowBottom);
      expect(after).toEqual({ width: newWidth, bottom: windowBottom });
      expect(computeKeyboardLift("android", 250, newBottom, after!.bottom)).toBe(expectedLift);
    }
  );

  it("leaves baseline null when mounted with an already open keyboard", () => {
    expect(updateModalBaseline(null, 412, 540, true)).toBeNull();
  });
});

describe("resolveTrustedWindowBottom", () => {
  const portrait = { width: 412, height: 840 };
  const landscape = { width: 840, height: 412 };

  it("trusts a window that matches the measured root and the keyboard event", () => {
    expect(resolveTrustedWindowBottom(landscape, 840)).toBe(412);
    expect(resolveTrustedWindowBottom(landscape, 840, 840)).toBe(412);
    // Android reports the visible width without cutout or navigation bar.
    expect(resolveTrustedWindowBottom(landscape, 840, 744)).toBe(412);
  });

  it("rejects a window that still has the previous orientation", () => {
    expect(resolveTrustedWindowBottom(portrait, 840)).toBeNull();
    expect(resolveTrustedWindowBottom(portrait, 412, 840)).toBeNull();
    expect(resolveTrustedWindowBottom({ width: 0, height: 0 }, 412)).toBeNull();
  });
});

describe("useKeyboardHeight inside a rotating Android modal", () => {
  const originalOs = Platform.OS;
  const portrait = { width: 412, height: 840, scale: 2, fontScale: 1 };
  const landscape = { width: 840, height: 412, scale: 2, fontScale: 1 };
  let currentWindow = portrait;
  let rootSize = portrait;
  let keyboardListeners: Record<string, (event?: unknown) => void> = {};
  let onDimensionsChange: (() => void) | null = null;
  const removeDimensions = jest.fn();

  beforeEach(() => {
    (Platform as { OS: string }).OS = "android";
    currentWindow = portrait;
    rootSize = portrait;
    keyboardListeners = {};
    onDimensionsChange = null;
    removeDimensions.mockClear();
    jest.spyOn(Dimensions, "get").mockImplementation(() => currentWindow);
    jest.spyOn(Dimensions, "addEventListener").mockImplementation((_type, handler) => {
      onDimensionsChange = handler as unknown as () => void;
      return { remove: removeDimensions } as unknown as ReturnType<
        typeof Dimensions.addEventListener
      >;
    });
    jest.spyOn(Keyboard, "addListener").mockImplementation((name, handler) => {
      keyboardListeners[name] = handler as unknown as (event?: unknown) => void;
      return { remove: jest.fn() } as unknown as ReturnType<typeof Keyboard.addListener>;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    (Platform as { OS: string }).OS = originalOs;
  });

  const showKeyboard = (width: number, height: number) =>
    act(async () => keyboardListeners.keyboardDidShow({ endCoordinates: { width, height } }));

  async function renderInModal() {
    const hook = await renderHook(() => useKeyboardHeight({ insideModal: true }));
    const view = {
      measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) =>
        cb(0, 0, rootSize.width, rootSize.height),
    } as unknown as NonNullable<typeof hook.result.current.rootRef.current>;
    hook.result.current.rootRef.current = view;
    hook.result.current.containerRef.current = view;
    await act(async () => hook.result.current.onContainerLayout());
    await showKeyboard(412, 300);
    expect(hook.result.current.keyboardHeight).toBe(300);
    return hook;
  }

  it("recovers when the keyboard event arrives before Dimensions", async () => {
    const { result } = await renderInModal();
    rootSize = landscape;
    await showKeyboard(744, 250);
    currentWindow = landscape;
    await act(async () => onDimensionsChange?.());
    expect(result.current.keyboardHeight).toBe(250);
  });

  it("recovers when Dimensions update first and no new keyboard event follows", async () => {
    const { result } = await renderInModal();
    currentWindow = landscape;
    await act(async () => onDimensionsChange?.());
    rootSize = landscape;
    await act(async () => result.current.onContainerLayout());
    expect(result.current.keyboardHeight).toBe(300);
  });

  it("removes its listener and ignores measurements after unmount", async () => {
    const { result, unmount } = await renderInModal();
    let late: ((x: number, y: number, w: number, h: number) => void) | null = null;
    const rootMeasure = jest.fn();
    result.current.rootRef.current = { measureInWindow: rootMeasure } as never;
    result.current.containerRef.current = {
      measureInWindow: (cb: typeof late) => {
        late = cb;
      },
    } as never;
    await act(async () => result.current.onContainerLayout());
    await unmount();
    late!(0, 0, 412, 840);
    expect(rootMeasure).not.toHaveBeenCalled();
    expect(removeDimensions).toHaveBeenCalledTimes(1);
  });
});

describe("useKeyboardHeight", () => {
  it("returns keyboardLiftStyle derived from keyboardHeightSv", async () => {
    const { result, unmount } = await renderHook(() => useKeyboardHeight());
    expect(result.current.keyboardLiftStyle).toEqual({ paddingBottom: 0 });
    expect(result.current.isKeyboardVisible).toBe(false);
    await unmount();
  });
});

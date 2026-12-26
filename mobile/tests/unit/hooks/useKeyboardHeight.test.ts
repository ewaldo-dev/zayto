import { renderHook } from "@testing-library/react-native";
import {
  computeKeyboardLift,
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

  it("does not record a shrunk baseline when width changes while keyboard is open, then resets when closed", () => {
    const portrait = updateModalBaseline(null, 412, 840, false);
    // Rotate to landscape while keyboard is still open
    const duringKb = updateModalBaseline(portrait, 840, 212, true);
    expect(duringKb).toEqual(portrait);

    // Keyboard closes in landscape -> baseline resets cleanly
    const afterKb = updateModalBaseline(duringKb, 840, 412, false);
    expect(afterKb).toEqual({ width: 840, bottom: 412 });
  });

  it("leaves baseline null when mounted with an already open keyboard", () => {
    expect(updateModalBaseline(null, 412, 540, true)).toBeNull();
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

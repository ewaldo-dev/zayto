import { computeKeyboardLift } from "../../../src/hooks/useKeyboardHeight";

jest.mock("react-native-reanimated", () => ({
  Easing: { out: () => () => 0, cubic: () => 0 },
  useSharedValue: () => ({ value: 0 }),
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

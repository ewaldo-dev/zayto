jest.mock("react-native-reanimated", () => ({
  Easing: { out: () => () => 0, cubic: () => 0 },
  useSharedValue: () => ({ value: 0 }),
  withTiming: (v: number) => v,
}));

import { computeEffectiveKeyboardHeight } from "../../../src/hooks/useKeyboardHeight";

describe("computeEffectiveKeyboardHeight", () => {
  it("returns 0 on Android when adjustResize already shrank the container by the keyboard height", () => {
    expect(computeEffectiveKeyboardHeight("android", 320, 860, 540)).toBe(0);
    expect(computeEffectiveKeyboardHeight("android", 320, 860, 535)).toBe(0);
  });

  it("returns only the remaining overlap on Android when container shrank partially", () => {
    expect(computeEffectiveKeyboardHeight("android", 320, 860, 760)).toBe(220);
  });

  it("returns full keyboard height on Android 15 edge-to-edge when container did not shrink", () => {
    expect(computeEffectiveKeyboardHeight("android", 320, 860, 860)).toBe(320);
  });

  it("always returns full keyboard height on iOS", () => {
    expect(computeEffectiveKeyboardHeight("ios", 336, 844, 844)).toBe(336);
    expect(computeEffectiveKeyboardHeight("ios", 336, 844, 508)).toBe(336);
  });

  it("returns 0 when keyboard is hidden", () => {
    expect(computeEffectiveKeyboardHeight("android", 0, 860, 860)).toBe(0);
    expect(computeEffectiveKeyboardHeight("ios", 0, 844, 844)).toBe(0);
  });
});

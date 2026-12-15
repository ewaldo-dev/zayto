import { computeEffectiveKeyboardHeight } from "../../../src/hooks/useKeyboardHeight";

jest.mock("react-native-reanimated", () => ({
  Easing: { out: () => () => 0, cubic: () => 0 },
  useSharedValue: () => ({ value: 0 }),
  withTiming: (v: number) => v,
}));

describe("computeEffectiveKeyboardHeight", () => {
  it("returns 0 on Android so native adjustResize never double-pads or clips inputs", () => {
    expect(computeEffectiveKeyboardHeight("android", 320)).toBe(0);
    expect(computeEffectiveKeyboardHeight("android", 280)).toBe(0);
  });

  it("returns full keyboard height on iOS", () => {
    expect(computeEffectiveKeyboardHeight("ios", 336)).toBe(336);
  });

  it("returns 0 when keyboard is hidden", () => {
    expect(computeEffectiveKeyboardHeight("android", 0)).toBe(0);
    expect(computeEffectiveKeyboardHeight("ios", 0)).toBe(0);
  });
});

import { computeEffectiveKeyboardHeight } from "../../../src/hooks/useKeyboardHeight";

jest.mock("react-native-reanimated", () => ({
  Easing: { out: () => () => 0, cubic: () => 0 },
  useSharedValue: () => ({ value: 0 }),
  withTiming: (v: number) => v,
}));

describe("computeEffectiveKeyboardHeight", () => {
  it("returns 0 on Android when container bounds are omitted", () => {
    expect(computeEffectiveKeyboardHeight("android", 320)).toBe(0);
    expect(computeEffectiveKeyboardHeight("android", 280)).toBe(0);
  });

  it("lifts Android edge-to-edge containers that did not shrink under the IME", () => {
    expect(computeEffectiveKeyboardHeight("android", 320, 792, 792)).toBe(320);
  });

  it("subtracts partial Android container shrink to avoid over-padding", () => {
    expect(computeEffectiveKeyboardHeight("android", 320, 792, 744)).toBe(272);
  });

  it("returns 0 on Android when native adjustResize fully shrinks the container", () => {
    expect(computeEffectiveKeyboardHeight("android", 320, 792, 472)).toBe(0);
  });

  it("returns full keyboard height on iOS", () => {
    expect(computeEffectiveKeyboardHeight("ios", 336)).toBe(336);
    expect(computeEffectiveKeyboardHeight("ios", 336, 844, 844)).toBe(336);
  });

  it("returns 0 when keyboard is hidden", () => {
    expect(computeEffectiveKeyboardHeight("android", 0, 792, 792)).toBe(0);
    expect(computeEffectiveKeyboardHeight("ios", 0)).toBe(0);
  });
});

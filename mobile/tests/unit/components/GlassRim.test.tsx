import { fireEvent, render } from "@testing-library/react-native";
import { AccessibilityInfo, Platform, StyleSheet } from "react-native";
import { GlassRim } from "@suryoye-ui";

interface Node {
  props: Record<string, unknown>;
  children: (Node | string)[] | null;
}

function collectProps(node: unknown): Record<string, unknown>[] {
  const { props, children } = node as Node;
  return [
    props,
    ...(children ?? []).flatMap((child) => (typeof child === "string" ? [] : collectProps(child))),
  ];
}

const HIDDEN = { includeHiddenElements: true };

async function renderMeasured(width = 320, height = 240, radius = 22) {
  const view = await render(<GlassRim radius={radius} />);
  await fireEvent(view.getByTestId("glass-rim", HIDDEN), "layout", {
    nativeEvent: { layout: { width, height, x: 0, y: 0 } },
  });
  const props = [view.toJSON()].flat().flatMap(collectProps);
  return { view, rects: props.filter((p) => p.rx !== undefined), props };
}

describe("GlassRim", () => {
  const originalOs = Platform.OS;

  afterEach(() => {
    Object.defineProperty(Platform, "OS", { value: originalOs, configurable: true });
    jest.restoreAllMocks();
  });

  test("draws nothing before it knows the card size", async () => {
    const view = await render(<GlassRim radius={22} />);

    expect(
      [view.toJSON()]
        .flat()
        .flatMap(collectProps)
        .some((p) => p.rx !== undefined)
    ).toBe(false);
  });

  test("follows the card corners with a bright rim that fades in the middle", async () => {
    const { rects, props } = await renderMeasured();

    expect(rects.at(-1)).toMatchObject({
      x: 0.75,
      y: 0.75,
      width: 318.5,
      height: 238.5,
      rx: 21.25,
      strokeWidth: 1.5,
    });
    const stops = props.filter((p) => p.offset !== undefined).map((p) => p.stopOpacity);
    expect(stops).toEqual([0.75, 0.12, 0.5]);
  });

  test("fades the inner glow in 24 faint steps, inside the card padding", async () => {
    const { rects } = await renderMeasured();
    const glow = rects.slice(0, -1) as { strokeWidth: number; strokeOpacity: number }[];

    expect(glow).toHaveLength(24);
    // Half of a stroke is clipped, so 16 shows as 8dp.
    expect(Math.max(...glow.map((r) => r.strokeWidth))).toBe(16);
    // Each step too faint to read as a band, together as bright as before at the very edge.
    expect(Math.max(...glow.map((r) => r.strokeOpacity))).toBeLessThanOrEqual(0.01);
    const total = glow.reduce((sum, r) => sum + r.strokeOpacity, 0);
    expect(total).toBeCloseTo(0.15, 5);
  });

  test("can leave out the glow, for a button too low to keep it off its text", async () => {
    const view = await render(<GlassRim radius={12} glow={false} />);
    await fireEvent(view.getByTestId("glass-rim", HIDDEN), "layout", {
      nativeEvent: { layout: { width: 280, height: 48, x: 0, y: 0 } },
    });
    const rects = [view.toJSON()]
      .flat()
      .flatMap(collectProps)
      .filter((p) => p.rx !== undefined);

    expect(rects).toHaveLength(1);
    expect(rects[0]).toMatchObject({ rx: 11.25, strokeWidth: 1.5 });
  });

  test("clamps SVG dimensions and radius to non-negative values for tiny layouts", async () => {
    const { rects } = await renderMeasured(1, 1, 0);
    const rim = rects.at(-1) as { width: number; height: number; rx: number };

    expect(rim.width).toBeGreaterThanOrEqual(0);
    expect(rim.height).toBeGreaterThanOrEqual(0);
    expect(rim.rx).toBeGreaterThanOrEqual(0);
  });

  test("ignores subpixel layout jitter without changing measured SVG size", async () => {
    const { view } = await renderMeasured(320.1, 240.2);
    await fireEvent(view.getByTestId("glass-rim", HIDDEN), "layout", {
      nativeEvent: { layout: { width: 320.3, height: 240.4, x: 0, y: 0 } },
    });
    const svgs = [view.toJSON()]
      .flat()
      .flatMap(collectProps)
      .filter((p) => p.width === 320 && p.height === 240);
    expect(svgs.length).toBeGreaterThan(0);
  });

  test("is a clipped decoration without touches", async () => {
    const { view } = await renderMeasured();
    const rim = view.getByTestId("glass-rim", HIDDEN);

    expect(rim.props.pointerEvents).toBe("none");
    expect(rim.props.accessibilityElementsHidden).toBe(true);
    expect(StyleSheet.flatten(rim.props.style)).toMatchObject({
      position: "absolute",
      overflow: "hidden",
      borderRadius: 22,
    });
  });

  test("is gone with reduced transparency on iOS", async () => {
    Object.defineProperty(Platform, "OS", { value: "ios", configurable: true });
    jest.spyOn(AccessibilityInfo, "isReduceTransparencyEnabled").mockResolvedValue(true);
    const view = await render(<GlassRim radius={22} />);

    expect(view.queryByTestId("glass-rim", HIDDEN)).toBeNull();
  });
});

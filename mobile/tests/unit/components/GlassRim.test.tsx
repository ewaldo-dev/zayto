import { fireEvent, render } from "@testing-library/react-native";
import { AccessibilityInfo, StyleSheet } from "react-native";
import { GlassRim } from "../../../src/components/decor/GlassRim";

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

async function renderMeasured(width = 320, height = 240) {
  const view = await render(<GlassRim radius={22} />);
  await fireEvent(view.getByTestId("glass-rim", HIDDEN), "layout", {
    nativeEvent: { layout: { width, height, x: 0, y: 0 } },
  });
  const props = [view.toJSON()].flat().flatMap(collectProps);
  return { view, rects: props.filter((p) => p.rx !== undefined), props };
}

describe("GlassRim", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("draws nothing before it knows the card size", async () => {
    const view = await render(<GlassRim radius={22} />);

    expect([view.toJSON()].flat().flatMap(collectProps).some((p) => p.rx !== undefined)).toBe(
      false
    );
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

  test("keeps the inner glow inside the 16dp padding, so it never sits under text", async () => {
    const { rects } = await renderMeasured();
    const glow = rects.slice(0, -1) as { strokeWidth: number; strokeOpacity: number }[];

    const widths = glow.map((r) => r.strokeWidth).sort((x, y) => y - x);
    expect(widths[0]).toBeLessThanOrEqual(32);
    // Coarse steps show up as rings: each layer may reach at most 1dp further in than the next,
    // and add too little light to have a visible edge.
    widths.slice(1).forEach((width, i) => expect(widths[i] - width).toBeLessThanOrEqual(2));
    expect(widths.at(-1)).toBeLessThanOrEqual(2);
    expect(Math.max(...glow.map((r) => r.strokeOpacity))).toBeLessThanOrEqual(0.02);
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

  test("is gone with reduced transparency", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceTransparencyEnabled").mockResolvedValue(true);
    const view = await render(<GlassRim radius={22} />);

    expect(view.queryByTestId("glass-rim", HIDDEN)).toBeNull();
  });
});

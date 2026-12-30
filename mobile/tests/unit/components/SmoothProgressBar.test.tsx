import React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import * as Reanimated from "react-native-reanimated";
import { clampProgressPct, SmoothProgressBar } from "@suryoye-ui";

describe("SmoothProgressBar", () => {
  test("clampProgressPct handles NaN, Infinity, negative, and > 100 inputs safely", () => {
    expect(clampProgressPct(Number.NaN)).toBe(0);
    expect(clampProgressPct(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampProgressPct(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(clampProgressPct(-25)).toBe(0);
    expect(clampProgressPct(0)).toBe(0);
    expect(clampProgressPct(42.5)).toBe(42.5);
    expect(clampProgressPct(150)).toBe(100);
  });

  test("exposes clamped accessibilityValue and applies custom height, radius, and style", async () => {
    const { toJSON, rerender } = await render(
      <SmoothProgressBar
        progressPct={Number.NaN}
        height={6}
        radius={3}
        style={{ flex: 0, width: "100%" }}
      />
    );

    const bar = toJSON();
    if (!bar) throw new Error("Expected rendered progress bar");
    expect(bar.props.accessibilityRole).toBe("progressbar");
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 0 });
    const flatStyle = StyleSheet.flatten(bar.props.style) as {
      height?: number;
      minHeight?: number;
      maxHeight?: number;
      borderRadius?: number;
      flex?: number;
    };
    expect(flatStyle.height).toBe(6);
    expect(flatStyle.minHeight).toBe(6);
    expect(flatStyle.maxHeight).toBe(6);
    expect(flatStyle.borderRadius).toBe(3);
    expect(flatStyle.flex).toBe(0);

    await rerender(<SmoothProgressBar progressPct={135} />);
    const updatedBar = toJSON();
    if (!updatedBar) throw new Error("Expected rendered progress bar");
    expect(updatedBar.props.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 100,
    });
  });

  test("supports fullWidth prop and allows caller style to override it", async () => {
    const { toJSON, rerender } = await render(<SmoothProgressBar progressPct={50} />);
    const defaultStyle = StyleSheet.flatten(toJSON()?.props.style) as {
      flex?: number;
      width?: string;
    };
    expect(defaultStyle.flex).toBe(1);
    expect(defaultStyle.width).toBeUndefined();

    await rerender(<SmoothProgressBar progressPct={50} fullWidth />);
    const fullStyle = StyleSheet.flatten(toJSON()?.props.style) as {
      flex?: number;
      width?: string;
    };
    // `flex: 0` would leave the fill 0 px high on web.
    expect(fullStyle.flex).toBeUndefined();
    expect(fullStyle.width).toBe("100%");

    await rerender(<SmoothProgressBar progressPct={50} fullWidth style={{ width: "80%" }} />);
    const overriddenStyle = StyleSheet.flatten(toJSON()?.props.style) as {
      width?: string;
    };
    expect(overriddenStyle.width).toBe("80%");
  });

  test("renders pill-capped percentage width fill without scaleX and hides cleanly at 0%", async () => {
    const { toJSON } = await render(<SmoothProgressBar progressPct={55} height={6} radius={999} />);

    const tree = toJSON() as { children?: { props?: { style?: unknown } }[] } | null;
    const fillStyle = StyleSheet.flatten(tree?.children?.[0]?.props?.style as never) as {
      width?: string;
      minWidth?: number;
      opacity?: number;
      borderRadius?: number;
      transform?: unknown;
    };
    expect(fillStyle.width).toBe("55%");
    expect(fillStyle.minWidth).toBe(6);
    expect(fillStyle.opacity).toBe(1);
    expect(fillStyle.borderRadius).toBe(3);
    expect(fillStyle.transform).toBeUndefined();

    const zeroRender = await render(<SmoothProgressBar progressPct={0} height={6} radius={999} />);
    const zeroTree = zeroRender.toJSON() as { children?: { props?: { style?: unknown } }[] } | null;
    const zeroFillStyle = StyleSheet.flatten(zeroTree?.children?.[0]?.props?.style as never) as {
      width?: string;
      minWidth?: number;
      opacity?: number;
    };
    expect(zeroFillStyle.width).toBe("0%");
    expect(zeroFillStyle.minWidth).toBe(0);
    expect(zeroFillStyle.opacity).toBe(0);
  });

  test.each([
    ["starts at fromPct", 20, false, "20%"],
    ["clamps fromPct", 140, false, "100%"],
    ["skips fromPct with reduced motion", 20, true, "55%"],
    ["starts at its value without fromPct", undefined, false, "55%"],
  ])("%s", async (_name, fromPct, reducedMotion, width) => {
    jest.mocked(Reanimated.useReducedMotion).mockReturnValueOnce(reducedMotion);
    const { toJSON } = await render(<SmoothProgressBar progressPct={55} fromPct={fromPct} />);
    const tree = toJSON() as { children?: { props?: { style?: unknown } }[] } | null;
    expect(StyleSheet.flatten(tree?.children?.[0]?.props?.style as never)).toMatchObject({ width });
    expect(toJSON()?.props.accessibilityValue).toMatchObject({ now: 55 });
  });

  test("supports optional accessibilityLabel and accessibilityValue overrides", async () => {
    const { getByRole } = await render(
      <SmoothProgressBar
        progressPct={50}
        accessibilityLabel="Stap 2 van 4"
        accessibilityValue={{ min: 1, max: 4, now: 2 }}
      />
    );

    const bar = getByRole("progressbar", { name: "Stap 2 van 4" });
    expect(bar.props.accessibilityValue).toEqual({ min: 1, max: 4, now: 2 });
  });
});

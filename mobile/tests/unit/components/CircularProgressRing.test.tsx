import React from "react";
import { Text } from "react-native";
import { render } from "@testing-library/react-native";
import { CircularProgressRing } from "@suryoye-ui";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

interface JsonNode {
  type?: string;
  props?: Record<string, unknown>;
  children?: (JsonNode | string)[] | null;
}

function findNodes(
  node: JsonNode | string | null | undefined,
  predicate: (n: JsonNode) => boolean,
  acc: JsonNode[] = []
): JsonNode[] {
  if (!node || typeof node === "string") return acc;
  if (predicate(node)) acc.push(node);
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      findNodes(child, predicate, acc);
    }
  }
  return acc;
}

describe("CircularProgressRing", () => {
  beforeEach(() => {
    useAppStore.setState({ themeMode: "light" });
  });

  test("omits active arc at 0% (no round-cap dot artifact) and exposes progressbar semantics", async () => {
    const theme = buildSuryoyeTheme("light");
    const { toJSON } = await render(<CircularProgressRing progressPct={0} />);
    const root = toJSON() as JsonNode;

    expect(root.props?.accessibilityRole).toBe("progressbar");
    expect(root.props?.accessibilityValue).toEqual({ min: 0, max: 100, now: 0 });

    const circles = findNodes(root, (n) => typeof n.props?.r === "number");
    expect(circles).toHaveLength(1);
    expect(circles[0].props?.stroke).toBe(theme.borderStrong);
  });

  test("renders rounded progress arc with rotate(-90 cx cy) transform and accurate dashoffset", async () => {
    const theme = buildSuryoyeTheme("light");
    const { toJSON } = await render(
      <CircularProgressRing progressPct={55} size={38} strokeWidth={4} />
    );
    const root = toJSON() as JsonNode;

    expect(root.props?.accessibilityValue).toEqual({ min: 0, max: 100, now: 55 });

    const rotatedGroups = findNodes(root, (n) => n.props?.transform === "rotate(-90 19 19)");
    expect(rotatedGroups).toHaveLength(1);

    const circles = findNodes(root, (n) => typeof n.props?.r === "number");
    expect(circles).toHaveLength(2);
    const activeArc = circles[1];
    const radius = (38 - 4) / 2;
    const circumference = 2 * Math.PI * radius;

    expect(activeArc.props?.stroke).toBe(theme.saffronIndicator);
    expect(activeArc.props?.strokeLinecap).toBe("round");
    expect(activeArc.props?.strokeDasharray).toBeCloseTo(circumference, 5);
    expect(activeArc.props?.strokeDashoffset).toBeCloseTo(circumference * 0.45, 5);
  });

  test("clamps NaN and > 100 inputs and renders optional centered children", async () => {
    const { rerender, toJSON, getByText } = await render(
      <CircularProgressRing progressPct={Number.NaN} />
    );
    expect((toJSON() as JsonNode).props?.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 0,
    });

    await rerender(
      <CircularProgressRing progressPct={145}>
        <Text>OK</Text>
      </CircularProgressRing>
    );
    const updated = toJSON() as JsonNode;
    expect(updated.props?.accessibilityValue).toEqual({ min: 0, max: 100, now: 100 });
    const circles = findNodes(updated, (n) => typeof n.props?.r === "number");
    expect(circles).toHaveLength(2);
    expect(circles[1].props?.strokeDashoffset).toBeCloseTo(0, 5);
    expect(getByText("OK")).toBeTruthy();
  });
});

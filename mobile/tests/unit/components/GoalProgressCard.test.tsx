import React from "react";
import { render } from "@testing-library/react-native";
import { GoalProgressCard } from "@suryoye-ui";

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

describe("GoalProgressCard", () => {
  test("renders title, meta, progressbar, and optional hint", async () => {
    const { getByText, queryByText, rerender, toJSON } = await render(
      <GoalProgressCard
        title="Dagdoel"
        meta="75 / 100 XP"
        progressPct={75}
        hint="Nog 25 XP tot je dagdoel"
        tone="saffron"
      />
    );

    expect(getByText("Dagdoel")).toBeTruthy();
    expect(getByText("75 / 100 XP")).toBeTruthy();
    expect(getByText("Nog 25 XP tot je dagdoel")).toBeTruthy();

    const bars = findNodes(
      toJSON() as JsonNode,
      (n) => n.props?.accessibilityRole === "progressbar"
    );
    expect(bars).toHaveLength(1);
    expect(bars[0].props?.accessibilityLabel).toBe("Dagdoel");
    expect(bars[0].props?.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 75,
    });

    await rerender(
      <GoalProgressCard title="Dagdoel" meta="30 / 100 XP" progressPct={30} tone="primary" />
    );
    expect(queryByText("Nog 25 XP tot je dagdoel")).toBeNull();
  });
});

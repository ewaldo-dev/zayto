import { render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { withTiming } from "react-native-reanimated";
import { LavaBackground } from "@suryoye-ui";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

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

describe("LavaBackground", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("renders three static radial-gradient blobs without starting continuous animations", async () => {
    const view = await render(<LavaBackground radius={22} />);
    const props = [view.toJSON()].flat().flatMap(collectProps);
    const peaks = props.filter((p) => p.offset === "0").map((p) => p.stopOpacity);

    expect(peaks).toEqual([0.9, 0.9, 0.9]);
    expect(withTiming).not.toHaveBeenCalled();
  });

  test("takes its own tints on a terracotta card", async () => {
    const colorsOf = async (tone?: "terracotta") => {
      const view = await render(<LavaBackground radius={22} tone={tone} />);
      return [view.toJSON()]
        .flat()
        .flatMap(collectProps)
        .map((p) => p.stopColor)
        .filter(Boolean);
    };
    const theme = buildSuryoyeTheme(
      useAppStore.getState().themeMode === "dark" ? "dark" : "light"
    );

    expect(new Set(await colorsOf())).toEqual(new Set([theme.heroLavaDeep, theme.heroLavaWarm]));
    expect(new Set(await colorsOf("terracotta"))).toEqual(
      new Set([theme.heroLavaClayDeep, theme.heroLavaClayWarm])
    );
  });

  test("stays behind the card: no touches, no screen reader, clipped to the card corners", async () => {
    const view = await render(<LavaBackground radius={22} />);
    const lava = view.getByTestId("lava", { includeHiddenElements: true });

    expect(lava.props.pointerEvents).toBe("none");
    expect(lava.props.accessibilityElementsHidden).toBe(true);
    expect(lava.props.importantForAccessibility).toBe("no-hide-descendants");
    expect(StyleSheet.flatten(lava.props.style)).toMatchObject({
      position: "absolute",
      overflow: "hidden",
      borderRadius: 22,
    });
  });

  test("gives every gradient its own id, also across two cards", async () => {
    const view = await render(
      <>
        <LavaBackground radius={22} />
        <LavaBackground radius={22} />
      </>
    );
    const props = [view.toJSON()].flat().flatMap(collectProps);
    const ids = props.map((p) => p.id).filter(Boolean);
    const fills = props.map((p) => p.fill).filter(Boolean);

    expect(ids).toHaveLength(6);
    expect(new Set(ids).size).toBe(6);
    expect(fills).toEqual(ids.map((id) => `url(#${id})`));
  });
});

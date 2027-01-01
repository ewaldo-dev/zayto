import { act, render } from "@testing-library/react-native";
import { AppState, StyleSheet, type AppStateStatus } from "react-native";
import { cancelAnimation, useReducedMotion, withTiming } from "react-native-reanimated";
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

/** The timing calls that send a blob towards the far end of its path. */
const outwardLegs = () => jest.mocked(withTiming).mock.calls.filter(([to]) => to === 1);

const layersOf = (tree: unknown) =>
  [tree]
    .flat()
    .flatMap(collectProps)
    .filter((p) => p.renderToHardwareTextureAndroid !== undefined);

describe("LavaBackground", () => {
  let onAppState: (state: AppStateStatus) => void;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useReducedMotion).mockReturnValue(false);
    jest.spyOn(AppState, "addEventListener").mockImplementation((_event, handler) => {
      onAppState = handler as (state: AppStateStatus) => void;
      return { remove: jest.fn() } as never;
    });
  });

  test("drifts two blobs, calmly, each as a ready-made GPU layer", async () => {
    const view = await render(<LavaBackground radius={22} animated />);
    await view.rerender(<LavaBackground radius={22} animated />);
    const layers = layersOf(view.toJSON());

    expect(layers).toHaveLength(2);
    for (const layer of layers) {
      expect(layer).toMatchObject({
        renderToHardwareTextureAndroid: true,
        shouldRasterizeIOS: true,
      });
      const { transform } = StyleSheet.flatten(layer.style as never) as {
        transform: Record<string, number>[];
      };
      // Only sliding: scaling would redraw or blur the layer.
      expect(transform.map((step) => Object.keys(step)[0])).toEqual(["translateX", "translateY"]);
      expect(Math.abs(transform[0].translateX)).toBeGreaterThanOrEqual(50);
      expect(Math.abs(transform[0].translateX)).toBeLessThanOrEqual(60);
    }
    const durations = outwardLegs().map(([, config]) => config?.duration ?? 0);
    // Calm, yet quick enough to notice.
    expect(Math.max(...durations)).toBe(15000);
  });

  test("fades out completely before the edge of each blob, so sliding never shows a rim", async () => {
    const view = await render(<LavaBackground radius={22} animated />);
    const props = [view.toJSON()].flat().flatMap(collectProps);

    expect(props.filter((p) => p.offset === "1").map((p) => p.stopOpacity)).toEqual([0, 0]);
    expect(props.filter((p) => p.offset === "0").map((p) => p.stopOpacity)).toEqual([0.9, 0.9]);
  });

  test.each([
    ["reduced motion", true, true],
    ["another screen in front", false, false],
  ])("stands still and holds no GPU layer with %s", async (_case, animated, reducedMotion) => {
    jest.mocked(useReducedMotion).mockReturnValue(reducedMotion);
    const view = await render(<LavaBackground radius={22} animated={animated} />);
    const layers = layersOf(view.toJSON());

    expect(withTiming).not.toHaveBeenCalled();
    expect(layers).toHaveLength(2);
    for (const layer of layers) {
      expect(layer).toMatchObject({
        renderToHardwareTextureAndroid: false,
        shouldRasterizeIOS: false,
      });
    }
  });

  test.each(["background", "inactive"] as const)(
    "pauses when the app is %s and goes on from the same spot",
    async (state) => {
      await render(<LavaBackground radius={22} animated />);

      await act(async () => onAppState(state));
      expect(cancelAnimation).toHaveBeenCalledTimes(2);

      jest.mocked(withTiming).mockClear();
      await act(async () => onAppState("active"));
      // The mock leaves a blob at the far end, so nothing of the first leg is left to travel.
      // A slide back to the start would show up here as a short timing towards 0.
      expect(jest.mocked(withTiming).mock.calls[0]).toMatchObject([1, { duration: 0 }]);
      const back = jest.mocked(withTiming).mock.calls.filter(([to]) => to === 0);
      expect(Math.min(...back.map(([, config]) => config?.duration ?? 0))).toBeGreaterThanOrEqual(
        12000
      );
    }
  );

  test("takes its own tints on a terracotta card", async () => {
    const colorsOf = async (tone?: "terracotta") => {
      const view = await render(<LavaBackground radius={22} tone={tone} animated />);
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
    const view = await render(<LavaBackground radius={22} animated />);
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
        <LavaBackground radius={22} animated />
        <LavaBackground radius={22} animated />
      </>
    );
    const props = [view.toJSON()].flat().flatMap(collectProps);
    const ids = props.map((p) => p.id).filter(Boolean);
    const fills = props.map((p) => p.fill).filter(Boolean);

    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
    expect(fills).toEqual(ids.map((id) => `url(#${id})`));
  });
});

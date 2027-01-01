import { act, render } from "@testing-library/react-native";
import { AppState, StyleSheet, type AppStateStatus } from "react-native";
import { cancelAnimation, useReducedMotion, withTiming } from "react-native-reanimated";
import { useIsFocused } from "expo-router";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { LavaBackground } from "../../../src/components/decor/LavaBackground";

jest.mock("expo-router", () => ({ useIsFocused: jest.fn(() => true) }));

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

/** How often a blob was told to start drifting (the slow timing towards 1). */
const driftStarts = () => jest.mocked(withTiming).mock.calls.filter(([to]) => to === 1).length;

describe("LavaBackground", () => {
  let onAppState: (state: AppStateStatus) => void;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useReducedMotion).mockReturnValue(false);
    jest.mocked(useIsFocused).mockReturnValue(true);
    jest.spyOn(AppState, "addEventListener").mockImplementation((_event, handler) => {
      onAppState = handler as (state: AppStateStatus) => void;
      return { remove: jest.fn() } as never;
    });
  });

  test("drifts three blobs while Start is in view", async () => {
    await render(<LavaBackground radius={22} />);

    expect(driftStarts()).toBe(3);
    expect(cancelAnimation).not.toHaveBeenCalled();
  });

  test.each([
    ["reduced motion", () => jest.mocked(useReducedMotion).mockReturnValue(true)],
    ["another screen in front", () => jest.mocked(useIsFocused).mockReturnValue(false)],
  ])("stands still with %s", async (_case, arrange) => {
    arrange();
    await render(<LavaBackground radius={22} />);

    expect(driftStarts()).toBe(0);
  });

  test.each(["background", "inactive"] as const)(
    "stops when the app is %s and resumes after",
    async (state) => {
      await render(<LavaBackground radius={22} />);

      await act(async () => onAppState(state));
      expect(cancelAnimation).toHaveBeenCalledTimes(3);

      jest.mocked(withTiming).mockClear();
      await act(async () => onAppState("active"));
      expect(driftStarts()).toBe(3);
    }
  );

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

    expect(new Set(await colorsOf())).toEqual(
      new Set([theme.heroLavaDeep, theme.heroLavaWarm])
    );
    expect(new Set(await colorsOf("terracotta"))).toEqual(
      new Set([theme.heroLavaClayDeep, theme.heroLavaClayWarm])
    );
  });

  test("moves far enough and is strong enough to be seen", async () => {
    const view = await render(<LavaBackground radius={22} />);
    await view.rerender(<LavaBackground radius={22} />);
    const props = [view.toJSON()].flat().flatMap(collectProps);

    const travel = props
      .map((p) => StyleSheet.flatten(p.style as never) as { transform?: { translateX?: number }[] })
      .flatMap((style) => style?.transform ?? [])
      .flatMap((step) => (step.translateX === undefined ? [] : [Math.abs(step.translateX)]));
    expect(travel).toHaveLength(3);
    expect(Math.min(...travel)).toBeGreaterThanOrEqual(50);

    const peaks = props.filter((p) => p.offset === "0").map((p) => p.stopOpacity);
    expect(peaks).toEqual([0.9, 0.9, 0.9]);
    const durations = jest
      .mocked(withTiming)
      .mock.calls.filter(([to]) => to === 1)
      .map(([, config]) => config?.duration ?? 0);
    expect(Math.max(...durations)).toBeLessThanOrEqual(7000);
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

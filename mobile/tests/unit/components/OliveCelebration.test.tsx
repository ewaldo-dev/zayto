import React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import * as Reanimated from "react-native-reanimated";
import {
  OliveCelebration,
  type OliveCelebrationProps,
  type OlivePlayback,
  ResultHero,
} from "@suryoye-ui";

const hidden = { includeHiddenElements: true };
const withTiming = jest.mocked(Reanimated.withTiming);
const cancelAnimation = jest.mocked(Reanimated.cancelAnimation);

function celebration(
  timeline: OliveCelebrationProps["timeline"],
  playback: OlivePlayback = "play",
  size = 144
) {
  return <OliveCelebration timeline={timeline} playback={playback} size={size} />;
}

type View = Awaited<ReturnType<typeof render>>;
const isLaughing = (view: View) =>
  StyleSheet.flatten(view.getByTestId("olive-laugh", hidden).props.style).opacity === 1;

/** Animated Views in the drawn tree, counted through the mocked style hook. */
async function countAnimatedViews(element: React.ReactElement): Promise<number> {
  const spy = jest.spyOn(Reanimated, "useAnimatedStyle");
  await render(element);
  const count = spy.mock.calls.length;
  spy.mockRestore();
  return count;
}

describe("OliveCelebration", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(Reanimated.useReducedMotion).mockReturnValue(false);
  });

  test("runs one linear clock for the whole timeline", async () => {
    await render(celebration("hop"));
    expect(withTiming).toHaveBeenCalledTimes(1);
    expect(withTiming).toHaveBeenCalledWith(
      1300,
      expect.objectContaining({ duration: 1300, easing: Reanimated.Easing.linear })
    );
  });

  test("reduced motion shows the end pose at once, also while parked", async () => {
    jest.mocked(Reanimated.useReducedMotion).mockReturnValue(true);
    for (const playback of ["play", "parked", "still"] as const) {
      const view = await render(celebration("stamp", playback));
      expect(isLaughing(view)).toBe(true);
      const seal = StyleSheet.flatten(view.getByTestId("olive-seal", hidden).props.style);
      expect(seal).toMatchObject({ opacity: 1, transform: [{ rotate: "-8deg" }, { scale: 1 }] });
    }
    expect(withTiming).not.toHaveBeenCalled();
  });

  test("still shows the end pose and stops an animation that is running", async () => {
    const view = await render(celebration("leap"));
    expect(isLaughing(view)).toBe(false);
    withTiming.mockClear();
    await view.rerender(celebration("leap", "still"));
    expect(cancelAnimation).toHaveBeenCalled();
    expect(withTiming).not.toHaveBeenCalled();
    await view.rerender(celebration("leap", "still"));
    expect(isLaughing(view)).toBe(true);
  });

  test("parked waits at the first frame and then plays once", async () => {
    const view = await render(celebration("stamp", "parked"));
    expect(withTiming).not.toHaveBeenCalled();
    expect(StyleSheet.flatten(view.getByTestId("olive-seal", hidden).props.style).opacity).toBe(0);
    await view.rerender(celebration("stamp", "play"));
    await view.rerender(celebration("stamp", "play"));
    expect(withTiming).toHaveBeenCalledTimes(1);
  });

  test("a new render does not restart it, leaving stops it, and a new mount plays again", async () => {
    const view = await render(celebration("wave"));
    await view.rerender(celebration("wave"));
    expect(withTiming).toHaveBeenCalledTimes(1);
    cancelAnimation.mockClear();
    await view.unmount();
    expect(cancelAnimation).toHaveBeenCalledTimes(1);
    await render(celebration("wave"));
    expect(withTiming).toHaveBeenCalledTimes(2);
  });

  test.each([
    ["hop", 10, 0, false],
    ["leap", 18, 8, false],
    ["stamp", 12, 0, true],
  ] as const)("%s moves %i views", async (timeline, animated, pieces, hasSeal) => {
    expect(await countAnimatedViews(celebration(timeline))).toBe(animated);
    const view = await render(celebration(timeline));
    expect(view.queryAllByTestId("olive-piece", hidden)).toHaveLength(pieces);
    expect(view.queryByTestId("olive-seal", hidden) !== null).toBe(hasSeal);
  });

  test("lies over the badge without touch, space, or a screen reader stop", async () => {
    const view = await render(<ResultHero icon={celebration("hop")} title="Klaar" size="lg" />);
    const root = view.getByTestId("olive-celebration", hidden);
    expect(root.props.pointerEvents).toBe("none");
    expect(StyleSheet.flatten(root.props.style)).toMatchObject({ position: "absolute" });
    expect(view.queryByTestId("olive-celebration")).toBeNull();
    expect(StyleSheet.flatten(root.parent?.props.style)).toMatchObject({ width: 80, height: 80 });
  });
});

import React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import * as Reanimated from "react-native-reanimated";
import { LevelUpEmblem, useLevelUpMotion } from "@suryoye-ui";
import { LEVEL_TIERS } from "../../../src/engine/levels";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const hidden = { includeHiddenElements: true };

function Subject() {
  const motion = useLevelUpMotion();
  return (
    <Reanimated.default.View testID="backdrop" style={motion.backdropStyle}>
      <LevelUpEmblem tier={LEVEL_TIERS[1]} clock={motion.clock} />
      <Reanimated.default.View testID="text" style={motion.textStyle} />
    </Reanimated.default.View>
  );
}

describe("LevelUpEmblem", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(Reanimated.useReducedMotion).mockReturnValue(false);
  });

  test("moves at most 24 views on one clock", async () => {
    const spy = jest.spyOn(Reanimated, "useAnimatedStyle");
    const view = await render(<Subject />);
    expect(spy.mock.calls.length).toBeLessThanOrEqual(24);
    spy.mockRestore();
    expect(Reanimated.withTiming).toHaveBeenCalledTimes(1);
    expect(view.getAllByTestId("olive-piece", hidden)).toHaveLength(11);
  });

  test("is hidden from screen readers, draws no feet, and keeps dark colors", async () => {
    const view = await render(<Subject />);
    expect(view.queryByTestId("level-up-emblem")).toBeNull();
    expect(view.getByTestId("level-up-emblem", hidden)).toBeTruthy();
    expect(view.queryByTestId("olive-feet", hidden)).toBeNull();
    const drawn = JSON.stringify(view.toJSON());
    expect(drawn).toContain(buildSuryoyeTheme("dark").oliveIndicator);
    expect(drawn).not.toContain(buildSuryoyeTheme("light").oliveIndicator);
  });

  test("reduced motion shows backdrop, text, and laughing olive at once", async () => {
    jest.mocked(Reanimated.useReducedMotion).mockReturnValue(true);
    const view = await render(<Subject />);
    for (const id of ["backdrop", "text", "olive-laugh"]) {
      expect(StyleSheet.flatten(view.getByTestId(id, hidden).props.style).opacity).toBe(1);
    }
    expect(Reanimated.withTiming).not.toHaveBeenCalled();
  });
});

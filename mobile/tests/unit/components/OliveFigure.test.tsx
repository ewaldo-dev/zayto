import fs from "node:fs";
import path from "node:path";
import React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import { useSharedValue } from "react-native-reanimated";
import { OliveFigure } from "../../../src/components/suryoye-ui/display/OliveFigure";
import { buildSuryoyeTheme, type SuryoyeTheme } from "../../../src/theme/colors";

const JUMP = {
  duration: 100,
  tracks: {
    joy: [
      [0, 1],
      [100, 0, "step"],
    ],
  },
} as const;

function Subject({ at, theme }: { at: number; theme: SuryoyeTheme }) {
  const clock = useSharedValue(at);
  return <OliveFigure clock={clock} timeline={JUMP} size={120} place="disc" theme={theme} />;
}

const display = path.resolve(__dirname, "../../../src/components/suryoye-ui/display");
const light = buildSuryoyeTheme("light");

describe("OliveFigure", () => {
  test("shows the calm face at rest and the laughing face in the air", async () => {
    const rest = await render(<Subject at={100} theme={light} />);
    const opacityOf = (view: typeof rest, id: string) =>
      StyleSheet.flatten(view.getByTestId(id, { includeHiddenElements: true }).props.style).opacity;
    expect(opacityOf(rest, "olive-calm")).toBe(1);
    expect(opacityOf(rest, "olive-laugh")).toBe(0);

    const air = await render(<Subject at={50} theme={light} />);
    expect(opacityOf(air, "olive-calm")).toBe(0);
    expect(opacityOf(air, "olive-laugh")).toBe(1);
  });

  test.each(["light", "dark"] as const)("takes its colors from the %s theme", async (mode) => {
    const theme = buildSuryoyeTheme(mode);
    const drawn = JSON.stringify((await render(<Subject at={0} theme={theme} />)).toJSON());
    for (const color of [theme.oliveFruit, theme.oliveFruitShade, theme.oliveIndicator]) {
      expect(drawn).toContain(color);
    }
  });

  test.each([
    ["light", "onSaffron", 0.13],
    ["dark", "onSolid", 0.1],
  ] as const)("casts a shadow that shows on a %s disc", async (mode, color, opacity) => {
    const theme = buildSuryoyeTheme(mode);
    const view = await render(<Subject at={0} theme={theme} />);
    const shadow = view.getByTestId("olive-shadow", { includeHiddenElements: true });
    expect(StyleSheet.flatten(shadow.props.style)).toMatchObject({
      backgroundColor: theme[color],
      opacity,
    });
  });

  test.each([
    "OliveFigure",
    "OliveBurst",
    "OliveSeal",
    "OliveCelebration",
    "OliveTwig",
    "LevelUpEmblem",
  ])("%s has no fixed colors and no endless motion", (name) => {
    const source = fs.readFileSync(path.join(display, `${name}.tsx`), "utf8");
    expect(source).not.toMatch(/#[0-9A-Fa-f]{3,8}\b|rgba?\(/);
    expect(source).not.toMatch(/withRepeat/);
  });
});

import { Dimensions, StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import { StatusLine, StreakTwigIcon } from "@suryoye-ui";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { contrastRatio } from "../../helpers/contrast";

const HIDDEN = { includeHiddenElements: true };

afterEach(() => useAppStore.setState({ themeMode: "light" }));

describe.each(["light", "dark"] as const)("StreakTwigIcon (%s)", (mode) => {
  const theme = buildSuryoyeTheme(mode);
  beforeEach(() => useAppStore.setState({ themeMode: mode }));

  test("practised today: filled green leaves with a golden olive", async () => {
    const view = await render(<StreakTwigIcon isActive />);
    expect(view.getByTestId("streak-twig-active", HIDDEN)).toBeTruthy();
    const leaves = view.getAllByTestId("streak-twig-leaf", HIDDEN);
    expect(leaves.length).toBeGreaterThanOrEqual(2);
    for (const surface of [theme.background, theme.surface, theme.surfaceElevated]) {
      for (const leaf of leaves) {
        expect(contrastRatio(leaf.props.fill, surface)).toBeGreaterThanOrEqual(3);
      }
      // The olive is small, so its edge carries the contrast.
      const olive = view.getByTestId("streak-twig-olive", HIDDEN);
      expect(contrastRatio(olive.props.stroke, surface)).toBeGreaterThanOrEqual(3);
    }
    expect(view.queryByTestId("streak-twig-bud", HIDDEN)).toBeNull();
  });

  test("still open: a line drawing with a bud, so the state never rests on color", async () => {
    const view = await render(<StreakTwigIcon isActive={false} />);
    expect(view.getByTestId("streak-twig-open", HIDDEN)).toBeTruthy();
    expect(view.queryByTestId("streak-twig-olive", HIDDEN)).toBeNull();
    const parts = [
      view.getByTestId("streak-twig-bud", HIDDEN),
      ...view.getAllByTestId("streak-twig-leaf", HIDDEN),
    ];
    for (const part of parts) {
      expect(part.props.fill).toBe("none");
      for (const surface of [theme.background, theme.surface, theme.surfaceElevated]) {
        expect(contrastRatio(part.props.stroke, surface)).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

test("keeps lines of at least 1 px at the smallest size", async () => {
  const size = 13;
  const view = await render(<StreakTwigIcon size={size} isActive={false} />);
  const icon = view.getByTestId("streak-twig-open", HIDDEN);
  expect([icon.props.width, icon.props.height]).toEqual([size, size]);
  const viewBoxWidth = Number(String(icon.props.viewBox).split(" ")[2]);
  const bud = view.getByTestId("streak-twig-bud", HIDDEN);
  expect((Number(bud.props.strokeWidth) * size) / viewBoxWidth).toBeGreaterThanOrEqual(1);
});

test("a status line takes the twig as its icon, lit by default", async () => {
  const view = await render(<StatusLine icon={StreakTwigIcon} text="Vandaag actief" reached />);
  const { fontScale } = Dimensions.get("window");
  expect(view.getByTestId("streak-twig-active", HIDDEN).props.width).toBe(14 * fontScale);
});

describe("status line text", () => {
  const original = Dimensions.get("window");
  afterEach(() => Dimensions.set({ window: original }));

  test.each([
    [1, "center"],
    [1.3, "center"],
    [2, "left"],
  ])("at %d it is aligned %s, so the icon stays next to wrapped lines", async (fontScale, side) => {
    Dimensions.set({ window: { width: 320, height: 568, scale: 2, fontScale } });
    const view = await render(<StatusLine icon={StreakTwigIcon} text="Vandaag actief" reached />);
    const text = StyleSheet.flatten(view.getByText("Vandaag actief").props.style);
    expect(text.textAlign).toBe(side);
  });
});

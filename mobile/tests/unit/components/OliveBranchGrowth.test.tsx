import fs from "node:fs";
import path from "node:path";
import { StyleSheet } from "react-native";
import { render, within } from "@testing-library/react-native";
import { useSharedValue } from "react-native-reanimated";
import { OliveBranchGrowth, type OliveBranchGrowthProps } from "@suryoye-ui";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { useAppStore } from "../../../src/store/useAppStore";

type SceneProps = Partial<Omit<OliveBranchGrowthProps, "clock">> & { at: number };

function Scene({ at, ...props }: SceneProps) {
  const clock = useSharedValue(at);
  return <OliveBranchGrowth clock={clock} kind="first" days={1} isEarned height={184} {...props} />;
}

const HIDDEN = { includeHiddenElements: true };

async function drawScene(props: SceneProps) {
  const view = await render(<Scene {...props} />);
  const styleOf = (id: string) => StyleSheet.flatten(view.getByTestId(id, HIDDEN).props.style);
  const scaleOf = (id: string) =>
    (styleOf(id).transform as unknown as { scale?: number }[]).find((t) => "scale" in t)?.scale;
  return { view, styleOf, scaleOf };
}

afterEach(() => useAppStore.setState({ themeMode: "light" }));

describe("OliveBranchGrowth", () => {
  test.each([
    ["daily", 3, 0, 0],
    ["daily", 3, 1300, 1],
    ["first", 1, 0, 0],
    ["first", 1, 700, 0],
    ["first", 1, 1300, 0],
    ["first", 1, 3000, 1],
  ] as const)("%s day %i at %i ms shows the new leaf at scale %d", async (kind, days, at, size) => {
    const { scaleOf } = await drawScene({ kind, days, at });
    expect(scaleOf("branch-new-leaf")).toBe(size);
  });

  test("the daily leaf is opening at 700 ms", async () => {
    const { scaleOf } = await drawScene({ kind: "daily", days: 3, at: 700 });
    expect(scaleOf("branch-new-leaf")).toBeGreaterThan(0);
    expect(scaleOf("branch-new-leaf")).toBeLessThan(1.12);
  });

  test("the bud is there from the first frame", async () => {
    const { styleOf } = await drawScene({ at: 0 });
    expect(styleOf("branch-bud").opacity ?? 1).toBe(1);
  });

  test.each([
    [1, 0, 0],
    [5, 4, 1],
    [14, 13, 2],
    [365, 13, 5],
  ])("day %i: %i older leaves, one new leaf, %i olives", async (days, older, olives) => {
    const { view } = await drawScene({ kind: "daily", days, at: 1900 });
    expect(view.queryAllByTestId("branch-leaf", HIDDEN)).toHaveLength(older);
    expect(view.getAllByTestId("branch-new-leaf", HIDDEN)).toHaveLength(1);
    expect(view.queryAllByTestId("branch-olive", HIDDEN)).toHaveLength(olives);
  });

  test("a return grows from an older branch with leaves, a first day does not", async () => {
    const back = await drawScene({ kind: "return", at: 0 });
    expect(back.view.getByTestId("branch-old", HIDDEN)).toBeTruthy();
    expect(back.view.getAllByTestId("branch-old-leaf", HIDDEN)).toHaveLength(3);
    const first = await drawScene({ kind: "first", at: 0 });
    expect(first.view.queryByTestId("branch-old", HIDDEN)).toBeNull();
  });

  test("leaves fly only after an earned session, and more of them on a milestone", async () => {
    const piecesOf = async (props: SceneProps) =>
      (await drawScene(props)).view.queryAllByTestId("branch-flying-leaf", HIDDEN).length;
    expect(await piecesOf({ at: 1600, isEarned: false })).toBe(0);
    const normal = await piecesOf({ at: 1600 });
    expect(normal).toBeGreaterThan(0);
    expect(await piecesOf({ at: 1600, kind: "milestone", days: 7 })).toBeGreaterThan(normal);
  });

  test("six leaves of a milestone are still there at the end", async () => {
    const { view, styleOf } = await drawScene({ at: 3000, kind: "milestone", days: 7 });
    expect(styleOf("branch-resting-leaves").opacity ?? 1).toBe(1);
    expect(styleOf("branch-passing-leaves").opacity).toBe(0);
    const resting = within(view.getByTestId("branch-resting-leaves", HIDDEN));
    expect(resting.getAllByTestId("branch-flying-leaf", HIDDEN)).toHaveLength(6);
  });

  test("the branch of before the break keeps green leaves on its bare stem", async () => {
    const { view } = await drawScene({ kind: "return", at: 3000 });
    const theme = buildSuryoyeTheme("light");
    const leaf = JSON.stringify(
      view
        .getAllByTestId("branch-old-leaf", HIDDEN)[0]
        .children.map((child) => (typeof child === "string" ? child : child.props))
    );
    expect(leaf).toContain(theme.railCompleted);
    expect(leaf).not.toContain(theme.archStroke);
  });

  test.each([184, 148, 120])("keeps to its height of %i", async (height) => {
    const { styleOf } = await drawScene({ at: 0, height });
    expect(styleOf("olive-branch").height).toBe(height);
  });

  test("is hidden from screen readers and takes no touches", async () => {
    const { view } = await drawScene({ at: 0 });
    const scene = view.getByTestId("olive-branch", HIDDEN);
    expect(scene.props.accessibilityElementsHidden).toBe(true);
    expect(scene.props.importantForAccessibility).toBe("no-hide-descendants");
    expect(scene.props.pointerEvents).toBe("none");
  });

  test.each(["light", "dark"] as const)("takes its colors from the %s theme", async (mode) => {
    useAppStore.setState({ themeMode: mode });
    const theme = buildSuryoyeTheme(mode);
    const { view, styleOf } = await drawScene({ kind: "return", days: 1, at: 3000 });
    const drawn = JSON.stringify(view.toJSON());
    for (const color of [theme.oliveIndicator, theme.archStroke, theme.saffron]) {
      expect(drawn).toContain(color);
    }
    expect(styleOf("branch-sun").opacity).toBeCloseTo(0.28, 2);
  });

  test.each(["OliveBranchGrowth", "StreakTwigIcon"])(
    "%s has no fixed colors and no endless motion",
    (name) => {
      const dir = path.resolve(__dirname, "../../../src/components/suryoye-ui/display");
      const source = fs.readFileSync(path.join(dir, `${name}.tsx`), "utf8");
      expect(source).not.toMatch(/#[0-9A-Fa-f]{3,8}\b|rgba?\(/);
      expect(source).not.toMatch(/withRepeat/);
    }
  );
});

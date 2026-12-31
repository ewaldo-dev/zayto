import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import { ScriptSplitRow } from "../../../src/components/typography/ScriptSplitRow";
import { ScriptDisplayMode, useAppStore } from "../../../src/store/useAppStore";

const SERTO = "ܡܽܘܟ݂ܠܳܐ";
const SERTO_MATCH = /\u0721/;

const renderRow = (props: Partial<Parameters<typeof ScriptSplitRow>[0]> = {}) =>
  render(<ScriptSplitRow testID="script-split" latin="Muklo" serto={SERTO} {...props} />);

const styleOf = (view: Awaited<ReturnType<typeof renderRow>>, testID: string) =>
  StyleSheet.flatten(view.getByTestId(testID).props.style);

describe("ScriptSplitRow", () => {
  afterEach(() => {
    useAppStore.setState({ scriptMode: "dual" });
  });

  test("dual mode shows Latin and caption on the left and Serto on the right", async () => {
    const view = await renderRow({ caption: "Eten" });
    expect(view.getByTestId("script-split-left")).toBeTruthy();
    expect(view.getByText("Muklo")).toBeTruthy();
    expect(view.getByText("Eten")).toBeTruthy();
    expect(view.getByText(SERTO_MATCH)).toBeTruthy();
  });

  test("wraps with real gaps and keeps Serto pushed to the right", async () => {
    const view = await renderRow();
    const row = styleOf(view, "script-split");
    expect(row.flexWrap).toBe("wrap");
    expect(row.columnGap).toBe(12);
    expect(row.rowGap).toBe(4);
    expect(styleOf(view, "script-split-serto").marginLeft).toBe("auto");
  });

  test("centres Serto on a two-line left side and keeps one line on the baseline", async () => {
    const withCaption = await renderRow({ caption: "Eten" });
    expect(styleOf(withCaption, "script-split").alignItems).toBe("center");
    await withCaption.unmount();
    const single = await renderRow();
    expect(styleOf(single, "script-split").alignItems).toBe("baseline");
  });

  test("Serto only without a caption renders no left wrapper at all", async () => {
    useAppStore.setState({ scriptMode: "serto_only" });
    const view = await renderRow();
    expect(view.queryByTestId("script-split-left")).toBeNull();
    expect(view.queryByText("Muklo")).toBeNull();
    expect(styleOf(view, "script-split-serto").marginLeft).toBe("auto");
  });

  test("Serto only keeps the caption on the left", async () => {
    useAppStore.setState({ scriptMode: "serto_only" });
    const view = await renderRow({ caption: "Eten" });
    expect(view.getByText("Eten")).toBeTruthy();
    expect(view.queryByText("Muklo")).toBeNull();
  });

  test("Latin only shows no Serto column", async () => {
    useAppStore.setState({ scriptMode: "latin_only" });
    const view = await renderRow();
    expect(view.getByText("Muklo")).toBeTruthy();
    expect(view.queryByTestId("script-split-serto")).toBeNull();
  });

  test.each<ScriptDisplayMode>(["dual", "serto_only"])(
    "falls back to Latin when Serto is empty, whitespace, or annotation-only (%s)",
    async (scriptMode) => {
      useAppStore.setState({ scriptMode });
      for (const emptySerto of ["", "   ", "(ܐܬܹ)"]) {
        const view = await renderRow({ serto: emptySerto });
        expect(view.getByText("Muklo")).toBeTruthy();
        expect(view.queryByTestId("script-split-serto")).toBeNull();
        await view.unmount();
      }
    }
  );

  test("omits the left column when cleaned Latin is empty and there is no caption", async () => {
    const view = await renderRow({ latin: "   " });
    expect(view.queryByTestId("script-split-left")).toBeNull();
    expect(view.getByTestId("script-split-serto")).toBeTruthy();
  });

  test("forceMode wins over the stored setting", async () => {
    useAppStore.setState({ scriptMode: "serto_only" });
    const view = await renderRow({ forceMode: "latin_only" });
    expect(view.getByText("Muklo")).toBeTruthy();
    expect(view.queryByText(SERTO_MATCH)).toBeNull();
  });
});

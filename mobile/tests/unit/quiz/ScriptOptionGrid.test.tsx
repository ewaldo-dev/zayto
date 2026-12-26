import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { ScriptOptionGrid } from "../../../src/features/quiz/components/ScriptOptionGrid";

const OPTIONS = [
  { id: "opt_a", label: "ܐ", sublabel: "Olaf", isSerto: true },
  { id: "opt_b", label: "b", sublabel: "Beth", isSerto: false },
];

describe("ScriptOptionGrid", () => {
  const theme = buildSuryoyeTheme("light");

  test("renders Serto padding/RTL and Latin typography with sublabels", async () => {
    const onSelect = jest.fn();
    const { getByText } = await render(
      <ScriptOptionGrid
        options={OPTIONS}
        selectedId={null}
        correctOptionId="opt_a"
        onSelect={onSelect}
      />
    );

    const sertoNode = getByText("\u2009ܐ\u2009");
    const sertoStyle = StyleSheet.flatten(sertoNode.props.style);
    expect(sertoStyle.fontFamily).toBe("NotoSansSyriacWestern-Regular");
    expect(sertoStyle.writingDirection).toBe("rtl");
    expect(sertoStyle.includeFontPadding).toBe(true);
    expect(sertoStyle.paddingHorizontal).toBe(8);

    const latinNode = getByText("b");
    const latinStyle = StyleSheet.flatten(latinNode.props.style);
    expect(latinStyle.fontFamily).toBe("NotoSans-Bold");
    expect(getByText("Beth")).toBeTruthy();

    await fireEvent.press(sertoNode);
    expect(onSelect).toHaveBeenCalledWith("opt_a");
  });

  test("disables Pressables and highlights correct/wrong borders after answering", async () => {
    const onSelect = jest.fn();
    const { getAllByRole } = await render(
      <ScriptOptionGrid
        options={OPTIONS}
        selectedId="opt_b"
        correctOptionId="opt_a"
        onSelect={onSelect}
      />
    );

    const [optA, optB] = getAllByRole("button");
    expect(optA.props.accessibilityState.disabled).toBe(true);
    expect(optB.props.accessibilityState.disabled).toBe(true);

    await fireEvent.press(optA);
    expect(onSelect).not.toHaveBeenCalled();

    expect(StyleSheet.flatten(optA.props.style).borderColor).toBe(theme.olive);
    expect(StyleSheet.flatten(optA.props.style).backgroundColor).toBe(theme.oliveSoft);
    expect(StyleSheet.flatten(optB.props.style).borderColor).toBe(theme.error);
    expect(StyleSheet.flatten(optB.props.style).backgroundColor).toBe(theme.primarySoft);
  });

  test("keeps Pressables enabled in examMode and highlights selected without leaking correctness", async () => {
    const onSelect = jest.fn();
    const { getAllByRole } = await render(
      <ScriptOptionGrid
        options={OPTIONS}
        selectedId="opt_b"
        correctOptionId="opt_a"
        examMode
        onSelect={onSelect}
      />
    );

    const [optA, optB] = getAllByRole("button");
    expect(optA.props.accessibilityState.disabled).toBe(false);
    expect(StyleSheet.flatten(optA.props.style).borderColor).toBe(theme.border);
    expect(StyleSheet.flatten(optB.props.style).borderColor).toBe(theme.primary);
    expect(StyleSheet.flatten(optB.props.style).backgroundColor).toBe(theme.primarySoft);

    await fireEvent.press(optA);
    expect(onSelect).toHaveBeenCalledWith("opt_a");
  });
});

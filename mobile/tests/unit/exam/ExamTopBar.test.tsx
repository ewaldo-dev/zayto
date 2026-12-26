import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { ExamTopBar } from "../../../src/features/exam/components/ExamTopBar";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

jest.mock("lucide-react-native", () => ({
  AlertTriangle: () => null,
  Clock: () => null,
  X: () => null,
}));

describe("ExamTopBar", () => {
  test("renders full untruncated exam titles without numberOfLines and >= 44pt abort target", async () => {
    const longTitle = "Fasetoets 1: Het schrift (hervat) en eerste gesprekken";
    const onAbort = jest.fn();

    const { getByText, getByLabelText, queryByTestId } = await render(
      <ExamTopBar
        title={longTitle}
        currentQuestion={5}
        totalQuestions={20}
        remainingSec={263}
        lowTimeThresholdSec={45}
        onAbort={onAbort}
      />
    );

    const titleNode = getByText(longTitle);
    expect(titleNode.props.numberOfLines).toBeUndefined();
    expect(titleNode.props.selectable).toBe(false);
    expect(getByText("5/20")).toBeTruthy();
    expect(getByText("4:23").props.selectable).toBe(false);
    expect(queryByTestId("exam-strike-pill")).toBeNull();

    const abortBtn = getByLabelText("Toets afbreken");
    const abortStyle = StyleSheet.flatten(abortBtn.props.style) as {
      minWidth?: number;
      minHeight?: number;
    };
    expect(abortStyle.minWidth).toBeGreaterThanOrEqual(44);
    expect(abortStyle.minHeight).toBeGreaterThanOrEqual(44);

    await fireEvent.press(abortBtn);
    expect(onAbort).toHaveBeenCalledTimes(1);
  });

  test("highlights timer Pill using errorText and renders persistent Strike pill when leaveWarnings > 0", async () => {
    const theme = buildSuryoyeTheme("light");
    const { getByText, getByTestId } = await render(
      <ExamTopBar
        title="Hoofdstuktoets: les 12"
        currentQuestion={10}
        totalQuestions={10}
        remainingSec={30}
        leaveWarnings={1}
        lowTimeThresholdSec={30}
        onAbort={jest.fn()}
      />
    );

    const timerText = getByText("0:30");
    const flattened = StyleSheet.flatten(timerText.props.style) as { color?: string };
    expect(flattened.color).toBe(theme.errorText);
    expect(timerText.props.selectable).toBe(false);

    const strikePill = getByTestId("exam-strike-pill");
    expect(strikePill.props.accessibilityLabel).toBe("Waarschuwing 1 van 2");
    expect(getByText("1/2").props.selectable).toBe(false);
  });

  test("handles zero totalQuestions safely without NaN progress or counter", async () => {
    const { toJSON, queryByText } = await render(
      <ExamTopBar
        title="Fasetoets 1: Het schrift"
        currentQuestion={1}
        totalQuestions={0}
        remainingSec={120}
        onAbort={jest.fn()}
      />
    );

    const findProgressBar = (node: any): any => {
      if (!node || typeof node === "string") return null;
      if (node.props?.accessibilityRole === "progressbar") return node;
      for (const child of node.children ?? []) {
        const hit = findProgressBar(child);
        if (hit) return hit;
      }
      return null;
    };

    const bar = findProgressBar(toJSON());
    expect(bar?.props.accessibilityValue.now).toBe(0);
    expect(queryByText("1/0")).toBeNull();
  });
});

import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { ExamTopBar, formatExamClock } from "../../../src/features/exam/components/ExamTopBar";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

jest.mock("lucide-react-native", () => ({
  Clock: () => null,
  X: () => null,
}));

describe("formatExamClock", () => {
  test("formats minutes and padded seconds and clamps negative/non-finite values", () => {
    expect(formatExamClock(263)).toBe("4:23");
    expect(formatExamClock(65)).toBe("1:05");
    expect(formatExamClock(0)).toBe("0:00");
    expect(formatExamClock(-12)).toBe("0:00");
    expect(formatExamClock(Number.NaN)).toBe("0:00");
  });
});

describe("ExamTopBar", () => {
  test("renders full untruncated exam titles without numberOfLines", async () => {
    const longTitle = "Fasetoets 1: Het schrift (hervat) en eerste gesprekken";
    const onAbort = jest.fn();

    const { getByText, getByLabelText } = await render(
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
    expect(getByText("5/20")).toBeTruthy();
    expect(getByText("4:23")).toBeTruthy();

    await fireEvent.press(getByLabelText("Toets afbreken"));
    expect(onAbort).toHaveBeenCalledTimes(1);
  });

  test("highlights timer using errorText when remainingSec is at or below threshold", async () => {
    const { getByText } = await render(
      <ExamTopBar
        title="Hoofdstuktoets: les 12"
        currentQuestion={10}
        totalQuestions={10}
        remainingSec={30}
        lowTimeThresholdSec={30}
        onAbort={jest.fn()}
      />
    );

    const timerText = getByText("0:30");
    const flattened = Array.isArray(timerText.props.style)
      ? Object.assign({}, ...timerText.props.style.filter(Boolean))
      : timerText.props.style;
    expect(flattened.color).toBe(buildSuryoyeTheme("light").errorText);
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

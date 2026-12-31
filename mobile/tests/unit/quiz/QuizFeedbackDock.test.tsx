import React from "react";
import { render } from "@testing-library/react-native";
import { QuizFeedbackDock } from "../../../src/features/quiz/components/QuizFeedbackDock";

const SOLUTION = { latin: "aṯën", mode: "latin_only" as const };
const NOTE = { verdictNl: "Bijna exact!", detailNl: "Officiële spelling: šlomo" };

type DockProps = React.ComponentProps<typeof QuizFeedbackDock>;

const dock = (props: Partial<DockProps>) => (
  <QuizFeedbackDock isCorrect earnedXp={0} solution={null} onNext={jest.fn()} {...props} />
);
const spoken = (view: Awaited<ReturnType<typeof render>>) =>
  view.getByTestId("answer-verdict").props.accessibilityLabel;

describe("QuizFeedbackDock", () => {
  test("a wrong answer shows the solution under the verdict", async () => {
    const view = await render(dock({ isCorrect: false, solution: SOLUTION }));
    expect(view.getByText("Niet goed")).toBeTruthy();
    expect(view.getByText("aṯën")).toBeTruthy();
    expect(spoken(view)).toBe("Niet goed. aṯën");
  });

  test("a wrong answer without anything new shows only the verdict", async () => {
    const view = await render(dock({ isCorrect: false }));
    expect(spoken(view)).toBe("Niet goed");
    expect(view.queryByTestId("answer-verdict-detail")).toBeNull();
  });

  test("a correct answer never shows the solution or an audio button", async () => {
    const view = await render(dock({ solution: SOLUTION }));
    expect(spoken(view)).toBe("Goed!");
    expect(view.queryByText("aṯën")).toBeNull();
    expect(view.queryByLabelText("Opnieuw luisteren")).toBeNull();
  });

  test("a note splits into a short verdict and a detail line", async () => {
    const view = await render(dock({ feedbackNote: NOTE, solution: SOLUTION }));
    expect(view.getByText("Bijna exact!")).toBeTruthy();
    expect(view.getByText("Officiële spelling: šlomo")).toBeTruthy();
    expect(view.queryByText("Goed!")).toBeNull();
    expect(view.queryByText("aṯën")).toBeNull();
    expect(spoken(view)).toBe("Bijna exact! Officiële spelling: šlomo");
  });

  test("late XP changes only the hint of the button, not the live region", async () => {
    const view = await render(dock({ feedbackNote: NOTE }));
    const before = spoken(view);
    expect(view.getByLabelText("Volgende").props.accessibilityHint).toBeUndefined();

    await view.rerender(dock({ feedbackNote: NOTE, earnedXp: 8 }));
    expect(spoken(view)).toBe(before);
    expect(view.getByLabelText("Volgende").props.accessibilityHint).toBe("8 XP verdiend");
  });
});

import React from "react";
import { render } from "@testing-library/react-native";
import { ScriptLessonBottomDock } from "../../../src/features/alphabet/components/ScriptLessonBottomDock";

const spokenFor = async (selectedId: string, explanationNl?: string) => {
  const view = await render(
    <ScriptLessonBottomDock
      kind="quiz"
      canGoBackIntro={false}
      introCtaLabel="Verder"
      introCtaIsJoiningStep={false}
      selectedId={selectedId}
      correctOptionId="letter_a"
      explanationNl={explanationNl}
      isLastStep={false}
      onStepBack={jest.fn()}
      onAdvance={jest.fn()}
    />
  );
  expect(view.getByLabelText("Volgende")).toBeTruthy();
  return view.getByTestId("answer-verdict").props.accessibilityLabel;
};

describe("ScriptLessonBottomDock", () => {
  test("a correct answer shows only the verdict", async () => {
    expect(await spokenFor("letter_a", "Bet")).toBe("Goed!");
  });

  test("a wrong answer adds what is not on screen yet", async () => {
    expect(await spokenFor("letter_b", "Bet")).toBe("Niet goed. Bet");
  });

  test("the next button stays when there is nothing to add", async () => {
    expect(await spokenFor("letter_b")).toBe("Niet goed");
    expect(await spokenFor("letter_a")).toBe("Goed!");
  });
});
